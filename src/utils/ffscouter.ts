import {
  type FFApiError,
  type FFApiQueryResponse,
  type FFApiRateLimits,
  FLIGHTS_BATCH_MAX_TARGETS,
  query_flights_batch,
  query_stats,
} from "./api";
import { check_key_status } from "./check_key";
import { FFCache } from "./ffcache";
import { type FFConfig, ffconfig } from "./ffconfig";
import logger from "./logger";
import type {
  AggregateAnalyticsRow,
  AnalyticsEntry,
  CachedFlightData,
  FFData,
  Flight,
  PlayerFlightsResponse,
  PlayerId,
  Timestamp,
} from "./types";

const log = logger.child("api");

export type FFScouterOptions = {
  // The browser clock. Every read of the time in the class goes through it.
  now?: () => Timestamp;
  // Sends one batch of estimate requests to the FFScouter API.
  query?: typeof query_stats;
};

export const DB_NAME = "FFSV3-cache";

const RECHECK_RETRY_DELAY = 60 * 1000; // 60 seconds (1 minute)
const RECHECK_WINDOW_DURATION = 3 * 60 * 1000; // 3 minutes
const FINALIZED_NO_FLIGHT_TTL = 30 * 60 * 1000; // 30 minutes
// FF Scouter caches flight responses for ~60s, so polling faster gains nothing
const FLIGHT_LANDING_POLL_TTL = 60 * 1000;
// Longest a trip is reused without asking again, however far off its arrival
const FLIGHT_MAX_TTL = 10 * 60 * 1000;
const FLIGHT_BATCH_DELAY = 100; // Window to collect concurrent callers into one batch
const FLIGHT_PACING_DELAY = 1000; // 1 second pacing delay between batches
const FLIGHT_QUOTA_RETRY_DELAY = 5000; // Re-check the quota after this long
const GLOBAL_BUDGET_RESERVE = 50; // Pause flight queries when global remaining <= 50

type Job<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
  api_attempts: number;
};

/**
 * Fast query parameter extractor.
 * Avoids instantiating URLSearchParams, which is slow for a large number of entries.
 */
function getParamFast(queryString: string, paramName: string): string | null {
  if (!queryString) return null;

  const target = `${paramName}=`;
  if (!queryString.includes(target)) return null;

  let startIdx = 0;
  if (queryString.charCodeAt(0) === 63) {
    // '?'
    startIdx = 1;
  }

  let pos = queryString.indexOf(target, startIdx);
  while (pos !== -1) {
    if (
      pos === startIdx ||
      queryString.charCodeAt(pos - 1) === 38 || // '&'
      queryString.charCodeAt(pos - 1) === 63 // '?'
    ) {
      const valStart = pos + target.length;
      let valEnd = queryString.indexOf("&", valStart);
      if (valEnd === -1) {
        valEnd = queryString.length;
      }
      const rawVal = queryString.slice(valStart, valEnd);
      if (rawVal.indexOf("%") === -1 && rawVal.indexOf("+") === -1) {
        return rawVal;
      }
      try {
        return decodeURIComponent(rawVal.replace(/\+/g, " "));
      } catch {
        return rawVal;
      }
    }
    pos = queryString.indexOf(target, pos + 1);
  }
  return null;
}

export class FFScouter {
  private config: FFConfig;

  private cache: FFCache = new FFCache(DB_NAME);

  private pending = new Map<PlayerId, Job<FFData>>();

  public last_limits: FFApiRateLimits | undefined;

  private flight_queue = new Set<PlayerId>();
  private flight_timer: ReturnType<typeof setTimeout> | null = null;
  private flight_recheck_until = new Map<PlayerId, number>();
  private pending_flights = new Map<
    PlayerId,
    Array<{
      resolve: (value: PlayerFlightsResponse) => void;
      reject: (reason?: unknown) => void;
    }>
  >();

  private cache_queue = new Set<PlayerId>();
  private cache_delay = 10;
  private cache_timer: ReturnType<typeof setTimeout> | null = null;

  private api_queue = new Set<PlayerId>();
  private api_max_batch_size = 200;
  private api_initial_delay = 100;
  private api_default_delay = 1000;
  private api_timer: ReturnType<typeof setTimeout> | null = null;
  private api_attempts = 5;

  private now: () => Timestamp;
  private query: typeof query_stats;

  constructor(
    config: FFConfig,
    cache?: FFCache,
    options: FFScouterOptions = {},
  ) {
    this.config = config;
    // Read Date.now at each call, so a test that stubs Date.now controls it.
    this.now = options.now ?? (() => Date.now());
    // Read query_stats at each call too, so a module mock of the API that
    // leaves it out fails only when a test sends a batch.
    this.query = options.query ?? ((key, ids) => query_stats(key, ids));

    if (cache) {
      this.cache = cache;
    }
  }

  schedule = (fn: () => void | Promise<void>, delay: number) => {
    return setTimeout(fn, delay);
  };

  clear = (timer: ReturnType<typeof setTimeout> | null | undefined) => {
    if (timer) {
      clearTimeout(timer);
    }
  };

  // Queue request to get estimate from cache or api, batching both types of requests
  get = (player_id: PlayerId): Promise<FFData> => {
    // If a request is already in the queue, return the Promise to the calling
    const p = this.pending.get(player_id);
    if (p) {
      return p.promise;
    }

    let resolve!: (v: FFData) => void;
    let reject!: (e: unknown) => void;

    const promise = new Promise<FFData>((res, rej) => {
      resolve = res;
      reject = rej;
    });

    this.pending.set(player_id, { promise, resolve, reject, api_attempts: 0 });

    if (!this.config.key) {
      this.resolve(player_id, { player_id, no_data: true });
      return promise;
    }

    // Schedule cache lookup
    this.enqueue_cache(player_id);

    return promise;
  };

  clear_flight_cache = async (player_id: PlayerId): Promise<void> => {
    try {
      await this.cache.delete_flight(player_id);
    } catch (err) {
      log.error("Failed to delete flight from cache", err);
    }
  };

  // We assume that a flight estimate never changes once FF Scouter issues it,
  // and that nobody lands before the earliest arrival, so a leg is reused
  // until then. The views clear the entry when they see the player is not
  // flying, but they miss an early landing and new takeoff that happen while
  // nobody is looking. FLIGHT_MAX_TTL limits how long that stale leg lasts.
  // From earliest arrival on, the player may land (or land and take off
  // again), so re-ask at the server's cache interval: the API answers with
  // the same leg, a new leg, or null, and that answer replaces this one.
  private calculate_flight_cache_ttl = (
    result: PlayerFlightsResponse,
  ): number => {
    if (!result.current) {
      return FINALIZED_NO_FLIGHT_TTL;
    }
    // The spec marks arrival times nullable; without one, just poll.
    const earliest = result.current.earliest_arrival_time;
    if (typeof earliest !== "number") {
      return FLIGHT_LANDING_POLL_TTL;
    }
    const until_earliest = earliest * 1000 - this.now();
    return Math.min(
      FLIGHT_MAX_TTL,
      Math.max(FLIGHT_LANDING_POLL_TTL, until_earliest),
    );
  };

  enqueue_flight_api = (
    player_id: PlayerId,
    recheck_until?: number,
  ): Promise<PlayerFlightsResponse> => {
    let resolve!: (value: PlayerFlightsResponse) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<PlayerFlightsResponse>((res, rej) => {
      resolve = res;
      reject = rej;
    });

    if (recheck_until !== undefined) {
      this.flight_recheck_until.set(player_id, recheck_until);
    }

    const pending = this.pending_flights.get(player_id);
    if (pending) {
      pending.push({ resolve, reject });
      return promise;
    }

    this.pending_flights.set(player_id, [{ resolve, reject }]);
    this.flight_queue.add(player_id);
    this.schedule_flight_processor(FLIGHT_BATCH_DELAY);

    return promise;
  };

  private schedule_flight_processor = (delay: number) => {
    if (this.flight_timer) {
      return;
    }
    this.flight_timer = this.schedule(this.process_flight_queue, delay);
  };

  // Cache a player's batch result and turn it into what callers receive.
  // A null trip starts (or continues) the recheck window, since the API can
  // lag behind a takeoff that Torn already shows.
  private settle_flight = async (
    player_id: PlayerId,
    current: Flight | null,
  ): Promise<PlayerFlightsResponse> => {
    if (current) {
      const result: PlayerFlightsResponse = {
        player_id,
        current,
        recent_flights: [],
      };
      try {
        const ttl = this.calculate_flight_cache_ttl(result);
        await this.cache.update_flight(result, ttl);
      } catch (err) {
        log.error("Failed to update flight cache", err);
      }
      return result;
    }

    log.debug(`Start rechecking cycle for player ${player_id}`);
    const now = this.now();
    const recheck_until =
      this.flight_recheck_until.get(player_id) ?? now + RECHECK_WINDOW_DURATION;
    const rechecking_response: PlayerFlightsResponse = {
      player_id,
      current: null,
      recent_flights: [],
      rechecking: true,
      next_retry_at: now + RECHECK_RETRY_DELAY,
      recheck_until,
    };
    try {
      const remaining_ttl = Math.max(0, recheck_until - now);
      await this.cache.update_flight(rechecking_response, remaining_ttl);
    } catch (err) {
      log.error("Failed to update flight cache during recheck", err);
    }
    return rechecking_response;
  };

  private process_flight_queue = async () => {
    this.flight_timer = null;

    if (this.flight_queue.size === 0) {
      return;
    }

    if (
      this.last_limits &&
      this.last_limits.reset_time.getTime() > this.now() &&
      this.last_limits.remaining <= GLOBAL_BUDGET_RESERVE
    ) {
      log.warn(
        `Total API quota <= ${GLOBAL_BUDGET_RESERVE}. Deferring flight status checks to prioritize stats.`,
      );
      this.schedule_flight_processor(FLIGHT_QUOTA_RETRY_DELAY);
      return;
    }

    const ids = Array.from(this.flight_queue).slice(
      0,
      FLIGHTS_BATCH_MAX_TARGETS,
    );
    for (const id of ids) {
      this.flight_queue.delete(id);
    }

    log.debug(`Querying batched flight API for players [${ids}]`);
    try {
      const response = await query_flights_batch(this.config.key, ids);

      if (response.blank) {
        throw new Error(`Empty flight response returned for players [${ids}]`);
      }

      if (response.limits) {
        this.last_limits = response.limits;
      }

      // Settle (cache) every player first, then resolve all jobs with no
      // await before the finally-block deletes: a caller joining a player's
      // job list after it was resolved would otherwise never settle.
      const results = await Promise.all(
        ids.map((id) =>
          this.settle_flight(id, response.result.get(id) ?? null),
        ),
      );
      ids.forEach((id, i) => {
        const result = results[i];
        const jobs = this.pending_flights.get(id) ?? [];
        if (!result) return;
        for (const job of jobs) {
          job.resolve(result);
        }
      });
    } catch (err) {
      log.error(`Batched flight API query failed for [${ids}]:`, err);
      const apiErr = err as FFApiError;
      if (apiErr?.ff_api_limits) {
        this.last_limits = apiErr.ff_api_limits;
      }
      // Rejecting an already-resolved job is a no-op, so this only reaches
      // players the loop above didn't settle.
      for (const id of ids) {
        const jobs = this.pending_flights.get(id) ?? [];
        for (const job of jobs) {
          job.reject(err);
        }
      }
    } finally {
      for (const id of ids) {
        this.pending_flights.delete(id);
        this.flight_recheck_until.delete(id);
      }
      try {
        await this.cache.clean_expired();
      } catch (err) {
        log.error("Failed to clean expired cache entries", err);
      }

      if (this.flight_queue.size > 0) {
        this.schedule_flight_processor(FLIGHT_PACING_DELAY);
      }
    }
  };

  // Get flights for a player, utilizing cache; cache misses join the next flights batch
  get_flights = async (player_id: PlayerId): Promise<PlayerFlightsResponse> => {
    log.debug(`get_flights called for ${player_id}`);

    if (!this.config.key) {
      return {
        player_id,
        current: null,
        recent_flights: [],
      };
    }

    // Check cache
    let cached: CachedFlightData | null = null;
    try {
      cached = await this.cache.get_flight(player_id);
    } catch (err) {
      log.error("Failed to query flight cache", err);
    }

    if (cached) {
      log.debug(`Flight cache hit for player ${player_id}`);
      if (cached.rechecking) {
        const now = this.now();
        // If we exceeded the rechecking window, finalize as no-flight
        if (cached.recheck_until && now >= cached.recheck_until) {
          log.debug(
            `Rechecking window expired for player ${player_id}. Finalizing no data.`,
          );
          const final_response: PlayerFlightsResponse = {
            player_id: cached.player_id,
            current: null,
            recent_flights: cached.recent_flights,
            rechecking: false,
          };
          try {
            await this.cache.update_flight(
              final_response,
              FINALIZED_NO_FLIGHT_TTL,
            );
          } catch (err) {
            log.error("Failed to finalize flight cache", err);
          }
          return final_response;
        }

        // If it's time to retry the API call
        if (cached.next_retry_at && now >= cached.next_retry_at) {
          log.debug(
            `Retrying API call for player ${player_id} during recheck window`,
          );
          const result = await this.enqueue_flight_api(
            player_id,
            cached.recheck_until,
          );
          return result;
        }

        // Return the cached rechecking status if it's not time to retry yet
        return {
          player_id: cached.player_id,
          current: cached.current,
          recent_flights: cached.recent_flights,
          rechecking: true,
          next_retry_at: cached.next_retry_at,
          recheck_until: cached.recheck_until,
        };
      }

      // If not rechecking, just return the cached data
      return {
        player_id: cached.player_id,
        current: cached.current,
        recent_flights: cached.recent_flights,
      };
    }

    log.debug(`Flight cache miss for player ${player_id}. Querying API paced.`);

    // Query API paced
    const result = await this.enqueue_flight_api(player_id);
    return result;
  };

  // Tell the batch engine that the list of requests is complete for now so start processing
  // NOTE: Processing may have started earlier for some elements if queuing took longer than processing intervals
  complete = () => {
    void this.process_cache();
  };

  enqueue_cache = (player_id: PlayerId) => {
    log.debug(`Enqueuing cache ${player_id}`);
    this.cache_queue.add(player_id);

    this.schedule_cache();
  };

  schedule_cache = () => {
    if (this.cache_timer) {
      log.debug(`schedule_cache called but job already scheduled`);
      return;
    }
    log.debug(
      `schedule_cache called and job scheduled for ${this.cache_delay} ms`,
    );
    this.cache_timer = this.schedule(this.process_cache, this.cache_delay);
  };

  process_cache = async () => {
    if (this.cache_timer) {
      this.clear(this.cache_timer);
      this.cache_timer = null;
    }

    const ids = Array.from(this.cache_queue);
    this.cache_queue.clear();

    if (ids.length <= 0) {
      return;
    }

    let results: Map<PlayerId, FFData | null>;
    try {
      results = await this.cache.get(ids);
    } catch {
      // Cache failure is usually non-fatal; fall through to API
      results = new Map();
    }
    log.debug(`Received ${results.size} cache results`);

    for (const id of ids) {
      const v = results.get(id);
      if (v) {
        log.debug("Id", id, "found in cache. Resolving value.");
        this.resolve(id, v);
      } else {
        log.debug("Id", id, "not found in cache. Scheduling api call.");
        this.enqueue_api(id);
      }
    }
  };

  clear_cache = () => {
    this.cache.delete_db().catch((err: unknown) => {
      log.error("Failed to delete IndexedDB cache", err);
    });
    check_key_status.clear();
  };

  enqueue_api = (player_id: PlayerId) => {
    log.debug(`Enqueuing api ${player_id}`);
    this.api_queue.add(player_id);

    this.schedule_api();
  };

  schedule_api = (delay = this.api_initial_delay) => {
    if (this.api_timer) {
      log.debug(`schedule_api called but job already scheduled`);
      return;
    }
    log.debug(`schedule_api called and job scheduled for ${delay} ms`);
    this.api_timer = this.schedule(this.process_api, delay);
  };

  process_api = async () => {
    log.debug("process_api called");
    if (this.api_timer) {
      this.clear(this.api_timer);
      this.api_timer = null;
    }

    let ids = Array.from(this.api_queue);
    if (ids.length > this.api_max_batch_size) {
      ids = ids.slice(0, this.api_max_batch_size);
    }
    for (const id of ids) {
      this.api_queue.delete(id);
    }
    log.debug(`Processing ${ids} api requests`);

    if (ids.length <= 0) {
      log.debug("No ids found to query");
      return;
    }

    let next_run: number | undefined = this.api_default_delay;
    let results: FFApiQueryResponse;
    try {
      log.debug(`Calling query_stats with key=*** ids=[${ids}]`);
      results = await this.query(this.config.key, ids);
    } catch (err) {
      log.error("Received error response querying ffscouter api:", err);
      for (const id of ids) {
        this.reject(id, err);
      }

      const ff_error = err as FFApiError;
      results = {
        result: new Map(),
        blank: true,
        limits: ff_error.ff_api_limits,
      };
    }
    log.debug(
      `Received api results: blank=${results.blank}, count=${results.result.size}`,
    );

    // This is the case where we made too many requests close in time and Torn PDA returned nothing
    if (results.blank) {
      for (const id of ids) {
        this.requeue_api(id);
      }
    } else {
      try {
        await this.cache.update(Array.from(results.result.values()));
      } catch (err) {
        log.error("Failed to update cache", err);
      }
      for (const id of ids) {
        const v = results.result.get(id);
        if (v) {
          log.debug("Id", id, "found in results. Resolving value.");
          this.resolve(id, v);
        } else {
          log.debug("Id", id, "not found in results. Resolving no_data.");
          this.resolve(id, { player_id: id, no_data: true });
        }
      }
    }

    if (results.limits) {
      this.last_limits = results.limits;
      next_run = this.calculate_next_api_run(results.limits);
    }

    this.schedule_api(next_run);

    // At the end of every queue processing, clean expired stats
    try {
      await this.cache.clean_expired();
    } catch (err) {
      log.error("Failed to clean expired cache entries", err);
    }
  };

  calculate_next_api_run = (limits: FFApiRateLimits): number => {
    const ms_left = limits.reset_time.getTime() - this.now();
    let delay: number;
    // If we've passed the reset time (even with no requests left: the
    // browser clock can run ahead of the server's)
    if (ms_left < 0) {
      delay = this.api_initial_delay;
    }
    // If we have no more requests, wait till the limit resets
    else if (limits.remaining <= 0) {
      delay = ms_left;
    }
    // If we are in our first 25% of requests, let them spam quickly
    else if (limits.rate_limit * 0.75 < limits.remaining) {
      delay = this.api_default_delay;
    } else {
      delay = ms_left / limits.remaining;
    }
    // setTimeout runs a NaN or negative delay at once, so never return one.
    if (!Number.isFinite(delay)) return this.api_default_delay;
    return Math.max(0, delay);
  };

  /**
   * Promise lifecycle helpers
   */
  private resolve = (id: PlayerId, value: FFData) => {
    const entry = this.pending.get(id);
    if (!entry) return;

    entry.resolve(value);
    this.pending.delete(id);
  };

  private reject = (id: PlayerId, err: unknown) => {
    const entry = this.pending.get(id);
    if (!entry) return;

    entry.reject(err);
    this.pending.delete(id);
  };

  private requeue_api = (id: PlayerId) => {
    const entry = this.pending.get(id);
    if (!entry) return;

    entry.api_attempts++;
    if (entry.api_attempts > this.api_attempts) {
      this.reject(
        id,
        new Error(`Too many failed attempts to get stats for ${id}.`),
      );
      return false;
    }

    this.enqueue_api(id);
    return true;
  };

  add_analytics_entry = async (
    feature: string,
    player_id: PlayerId,
    status: "applied" | "ignored",
  ): Promise<void> => {
    if (!this.config.analytics_enabled) {
      return;
    }
    try {
      const url = window.location.origin + window.location.pathname;
      const params = window.location.search;
      const hash = window.location.hash;
      await this.cache.add_analytics({
        feature,
        player_id,
        status,
        url,
        params,
        hash,
      });
    } catch (err) {
      log.error("Failed to add analytics entry", err);
    }
  };

  get_analytics_entries = async (): Promise<AnalyticsEntry[]> => {
    try {
      return await this.cache.get_analytics();
    } catch (err) {
      log.error("Failed to get analytics entries", err);
      return [];
    }
  };

  get_aggregated_analytics = async (): Promise<AggregateAnalyticsRow[]> => {
    const entries = await this.get_analytics_entries();
    const aggregationMap = new Map<string, AggregateAnalyticsRow>();

    for (const entry of entries) {
      let param = "";
      if (entry.params) {
        param =
          getParamFast(entry.params, "sid") ||
          getParamFast(entry.params, "step") ||
          "";
      }
      if (!param && entry.hash) {
        let hashClean = entry.hash;
        if (hashClean.startsWith("#/")) {
          hashClean = hashClean.slice(2);
        } else if (hashClean.startsWith("#") || hashClean.startsWith("/")) {
          hashClean = hashClean.slice(1);
        }
        if (!hashClean.startsWith("!") && !hashClean.startsWith("?")) {
          hashClean = `?${hashClean}`;
        }
        param =
          getParamFast(hashClean, "sid") ||
          getParamFast(hashClean, "step") ||
          "";
      }

      const key = `${entry.url}|${param}|${entry.feature}|${entry.status}`;
      const existing = aggregationMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        aggregationMap.set(key, {
          url: entry.url,
          param: param || "-",
          feature: entry.feature,
          status: entry.status,
          count: 1,
        });
      }
    }

    return Array.from(aggregationMap.values());
  };

  get analytics_enabled(): boolean {
    return this.config.analytics_enabled;
  }

  clear_analytics = async (): Promise<void> => {
    try {
      await this.cache.clear_analytics();
    } catch (err) {
      log.error("Failed to clear analytics entries", err);
    }
  };
}

export const ffscouter = new FFScouter(ffconfig);
