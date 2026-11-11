import { TornApiClient } from "tornapi-typescript";
import { ffconfig } from "./ffconfig";
import logger from "./logger";
import { isInPDA } from "./pda";
import type {
  AvailableEstimates,
  EstimateSource,
  FFData,
  FFDataDistribution,
  Flight,
  PlayerId,
  SpySnapshot,
  TornApiKey,
  TornTimestampSec,
} from "./types";

/// <reference types="tampermonkey" />

const FF_SCOUTER_BASE_URL = "https://ffscouter.com/api/v1";

// This used to be Kwack's V1 wrapper. It turned into a v1 & v2 wrapper when I annoyed DKK so much he made it lol

export const client = new TornApiClient({
  defaultComment: `FFScouterV2-${__FF_SCOUTER_V2_VERSION__}`,
  defaultTimeout: 30,
  // you can also provide a http client implementation, but the default `fetch` will do for now
});

// Promise wrapper function
export async function gmRequest<T = object>(
  options: Tampermonkey.Request<T>,
): Promise<Tampermonkey.Response<T>> {
  if (isInPDA() && !ffconfig.debug_disable_pda_http) {
    const url = options.url as string;
    const headers = (options.headers as Record<string, string>) ?? {};
    const method = (options.method ?? "GET").toUpperCase();

    if (method === "POST") {
      const httpPost = window.PDA_httpPost;
      if (!httpPost) {
        throw new Error("PDA_httpPost is not available");
      }
      return (await httpPost(
        url,
        headers,
        options.data,
      )) as unknown as Tampermonkey.Response<T>;
    }

    const httpGet = window.PDA_httpGet;
    if (!httpGet) {
      throw new Error("PDA_httpGet is not available");
    }
    return (await httpGet(url, headers)) as unknown as Tampermonkey.Response<T>;
  }

  return new Promise((resolve, reject) => {
    // GM_xmlhttpRequest is a Tampermonkey global function, not a constructor.
    // biome-ignore lint/nursery/useCapitalizedConstructors: Tampermonkey global API
    GM_xmlhttpRequest({
      ...options,
      onload: (response) => resolve(response),
      onerror: (err) => reject(err),
      ontimeout: () => reject(new Error("Timeout making GM_xmlhttpRequest")),
    });
  });
}

// Replaces the value of the key parameter in a URL, so a logged URL never
// carries the player's API key.
export const redact_key = (url: string): string =>
  url.replace(/([?&]key=)[^&#]*/g, "$1***");

export const make_stats_url = (key: TornApiKey, player_ids: PlayerId[]) => {
  const query = new URLSearchParams([
    ["key", key],
    ["targets", player_ids.toString()],
  ]);
  return `${FF_SCOUTER_BASE_URL}/get-stats?${query.toString()}`;
};

export type FFSuccess = {
  player_id: number;
  fair_fight: number | null;
  bs_estimate: number | null;
  bs_estimate_human: string | null;
  bss_public: number | null;
  last_updated: number | null;
  source: EstimateSource;
  premium_insights_available: boolean;
  distribution: {
    last_updated: number;
    distribution_human: string;
    stats_percentage: {
      strength?: number;
      speed?: number;
      defense?: number;
      dexterity?: number;
    } | null;
  };
  available_estimates?: AvailableEstimates;
  spies?: SpySnapshot[];
};

// Fallback for responses missing the newer available_estimates/spies fields
// (e.g. a stale cached response shape) — keeps FFDataComplete's fields required
// without rejecting the rest of an otherwise-valid record.
const EMPTY_AVAILABLE_ESTIMATES: AvailableEstimates = {
  bss: null,
  premium: null,
  spies: null,
};

export type FFError = {
  code: number;
  error: string;
  // Optional fields from the spec's Error schema; retry_after_seconds is set
  // on 429 (code 21) responses so callers can back off appropriately.
  source?: "ffscouter" | "torn";
  torn_code?: number | null;
  retry_after_seconds?: number | null;
  detail?: string | null;
};

function is_ff_success(resp: FFSuccess[] | FFError): resp is FFSuccess[] {
  return (resp as FFError).code === undefined;
}

function is_ff_check_success(
  resp: FFCheckSuccess | FFError,
): resp is FFCheckSuccess {
  return (resp as FFError).code === undefined;
}

export type FFApiRateLimits = {
  reset_time: Date;
  remaining: number;
  rate_limit: number;
  this_minute: number;
};

export type FFApiQueryResponse = {
  result: Map<PlayerId, FFData>;
  blank: boolean;
  limits?: FFApiRateLimits;
};

export class FFApiError extends Error {
  ff_api_limits?: FFApiRateLimits;
  ff_api_error?: FFError;
  // HTTP status of the failed response, when known — lets callers separate
  // retriable server faults (5xx) from persistent 4xx states.
  ff_http_status?: number;

  constructor(
    message: string,
    options?: {
      cause?: Error;
      ff_api_limits?: FFApiRateLimits;
      ff_api_error?: FFError;
      ff_http_status?: number;
    },
  ) {
    super(message, options);
    this.ff_api_limits = options?.ff_api_limits;
    this.ff_api_error = options?.ff_api_error;
    this.ff_http_status = options?.ff_http_status;
  }
}

export type FFCheckSuccess = {
  key: string;
  is_registered: boolean;
  registered_at: number;
  last_used: number;
  policy_version: number;
  policy_update_required: boolean;
  is_premium: boolean;
  premium_expires_at: number;
  faction_id: number;
  faction_premium_expires_at: number;
  premium_entitlement_source: string;
  auto_od_insurance_payouts: boolean;
};

export type FFApiCheckResponse =
  | {
      result: FFCheckSuccess;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

// A number that is finite and more than 0. No estimate field can be 0.
function is_positive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

// A parsed JSON object whose fields are not checked yet.
type Untrusted<T> = { [K in keyof T]?: unknown };

function is_object<T>(value: unknown): value is Untrusted<T> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const ESTIMATE_SOURCES: readonly unknown[] = ["bss", "premium", "spies"];

// One record of a get-stats response. A required field that is missing, 0,
// or of the wrong type means no data for the player. An optional field of
// the wrong type reads as absent.
function read_stats_record(
  record: Untrusted<FFSuccess>,
  player_id: PlayerId,
): FFData {
  const {
    fair_fight,
    last_updated,
    bs_estimate,
    bs_estimate_human,
    bss_public,
    source,
    distribution: raw_distribution,
  } = record;
  if (
    !is_positive(fair_fight) ||
    !is_positive(last_updated) ||
    !is_positive(bs_estimate) ||
    !is_positive(bss_public) ||
    typeof bs_estimate_human !== "string" ||
    !bs_estimate_human ||
    typeof source !== "string" ||
    !source
  ) {
    return { no_data: true, player_id };
  }

  let distribution: FFDataDistribution | undefined;
  if (is_object<FFSuccess["distribution"]>(raw_distribution)) {
    const percentage = is_object<
      NonNullable<FFSuccess["distribution"]["stats_percentage"]>
    >(raw_distribution.stats_percentage)
      ? raw_distribution.stats_percentage
      : undefined;
    distribution = {
      last_updated: raw_distribution.last_updated,
      distribution_human: raw_distribution.distribution_human,
      stats_percentage: {
        strength: percentage?.strength,
        speed: percentage?.speed,
        defense: percentage?.defense,
        dexterity: percentage?.dexterity,
      },
    } as FFDataDistribution;
  }

  return {
    no_data: false,
    fair_fight,
    last_updated,
    bs_estimate,
    bs_estimate_human,
    bss_public,
    // A source that this build does not know shows as bss, with no marker.
    source: ESTIMATE_SOURCES.includes(source)
      ? (source as EstimateSource)
      : "bss",
    premium_insights_available: record.premium_insights_available === true,
    distribution,
    available_estimates: is_object<AvailableEstimates>(
      record.available_estimates,
    )
      ? (record.available_estimates as AvailableEstimates)
      : EMPTY_AVAILABLE_ESTIMATES,
    spies: Array.isArray(record.spies) ? (record.spies as SpySnapshot[]) : [],
    player_id,
  };
}

export const query_stats = async (
  key: TornApiKey,
  player_ids: PlayerId[],
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiQueryResponse> => {
  logger.debug("Calling query_stats with arguments", { player_ids });
  const url = make_stats_url(key, player_ids);

  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    return { result: new Map(), blank: true };
  }

  const limits = parse_limit_headers(resp.responseHeaders);
  let ff_response: FFSuccess[] | FFError | null;
  try {
    ff_response = JSON.parse(resp.responseText);
  } catch {
    logger.warn(
      `query_stats: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Couldn't parse response. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }
  if (ff_response == null) {
    // Shouldn't happen
    logger.warn(
      `query_stats: null response after parse. status=${resp.status}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Response not set. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  if (!is_ff_success(ff_response)) {
    throw new FFApiError(
      `API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`,
      { ff_api_error: ff_response, ff_api_limits: limits },
    );
  }

  if (resp.status !== 200) {
    logger.warn(
      `query_stats: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  if (!Array.isArray(ff_response)) {
    logger.warn(
      `query_stats: response is not a list. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Response is not a list. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  // Only records for requested IDs count. A record for another ID, or with
  // an ID that is not a number, is ignored. Of two records for one ID, the
  // last one wins.
  const requested = new Set<unknown>(player_ids);
  const results: Map<PlayerId, FFData> = new Map();
  for (const record of ff_response as unknown[]) {
    const player_id = (record as { player_id?: unknown } | null)?.player_id;
    if (!requested.has(player_id)) continue;
    results.set(
      player_id as PlayerId,
      read_stats_record(record as Untrusted<FFSuccess>, player_id as PlayerId),
    );
  }

  // Make sure the results we return contains an entry for every requested id
  for (const id of player_ids) {
    if (!results.get(id)) {
      results.set(id, {
        no_data: true,
        player_id: id,
      });
    }
  }

  return { result: results, blank: false, limits: limits };
};

const parse_limit_headers = (
  responseHeaders?: unknown,
): FFApiRateLimits | undefined => {
  if (typeof responseHeaders !== "string") {
    return undefined;
  }
  const headerLines = responseHeaders.split("\n");
  const headers: Map<string, string> = new Map();
  for (const line of headerLines) {
    const [key, value] = line.split(":", 2);
    if (!key || !value) {
      continue;
    }
    // HTTP field names are case-insensitive (RFC 9110 section 5.1).
    headers.set(key.trim().toLowerCase(), value.trim());
  }
  const reset_time_str = headers.get("x-ratelimit-reset-timestamp");
  const remaining_str = headers.get("x-ratelimit-remaining");
  const rate_limit_str = headers.get("x-ratelimit-limit");
  if (!reset_time_str || !remaining_str || !rate_limit_str) {
    return undefined;
  }
  const remaining = Number.parseInt(remaining_str, 10);
  const rate_limit = Number.parseInt(rate_limit_str, 10);
  const reset_time = new Date(Number.parseInt(reset_time_str, 10) * 1000);
  // A value that is not a number reads as no limits, the same as a missing
  // header, so the request engine never paces itself from NaN (#55).
  if (
    !Number.isFinite(remaining) ||
    !Number.isFinite(rate_limit) ||
    Number.isNaN(reset_time.getTime())
  ) {
    return undefined;
  }
  return {
    reset_time,
    remaining,
    rate_limit,
    this_minute: rate_limit - remaining,
  };
};

export const check_key = async (
  key: TornApiKey,
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiCheckResponse> => {
  if (!key) {
    return { blank: true };
  }

  const query = new URLSearchParams([["key", key]]);
  const url = `${FF_SCOUTER_BASE_URL}/check-key?${query.toString()}`;

  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    return { blank: true };
  }

  const limits = parse_limit_headers(resp.responseHeaders);
  let ff_response: FFCheckSuccess | FFError | null;
  try {
    ff_response = JSON.parse(resp.responseText);
  } catch {
    logger.warn(
      `check_key: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Couldn't parse response. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }
  if (ff_response == null) {
    // Shouldn't happen
    logger.warn(
      `check_key: null response after parse. status=${resp.status}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Response not set. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  if (!is_ff_check_success(ff_response)) {
    throw new FFApiError(
      `API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`,
      { ff_api_error: ff_response, ff_api_limits: limits },
    );
  }

  if (resp.status !== 200) {
    logger.warn(
      `check_key: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  return { result: ff_response, blank: false, limits: limits };
};

// The flights batch endpoint accepts 1-100 unique targets per request
// (spec v1.22.0, getPlayerFlightsBatch; code 23 above that).
export const FLIGHTS_BATCH_MAX_TARGETS = 100;

export type FFApiFlightsBatchResponse =
  | {
      // One entry per requested player; null when they aren't traveling.
      result: Map<PlayerId, Flight | null>;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

type FlightsBatchSuccess = {
  flights: { player_id: PlayerId; current: Flight | null }[];
};

export const make_flights_batch_url = (
  key: TornApiKey,
  targets: PlayerId[],
) => {
  const query = new URLSearchParams([
    ["key", key],
    ["targets", targets.toString()],
  ]);
  return `${FF_SCOUTER_BASE_URL}/player-flights/batch?${query.toString()}`;
};

function is_flights_batch_success(
  resp: FlightsBatchSuccess | FFError,
): resp is FlightsBatchSuccess {
  return (resp as FFError).code === undefined;
}

export const query_flights_batch = async (
  key: TornApiKey,
  targets: PlayerId[],
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiFlightsBatchResponse> => {
  logger.debug("Calling query_flights_batch with arguments", { targets });
  const url = make_flights_batch_url(key, targets);

  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    return { blank: true };
  }

  const limits = parse_limit_headers(resp.responseHeaders);
  let ff_response: FlightsBatchSuccess | FFError | null;
  try {
    ff_response = JSON.parse(resp.responseText);
  } catch {
    logger.warn(
      `query_flights_batch: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Couldn't parse response. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }
  if (ff_response == null) {
    logger.warn(
      `query_flights_batch: null response after parse. status=${resp.status}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. Response not set. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  if (!is_flights_batch_success(ff_response)) {
    throw new FFApiError(
      `API request failed. Error: ${ff_response.error}; Code: ${ff_response.code}`,
      { ff_api_error: ff_response, ff_api_limits: limits },
    );
  }

  if (resp.status !== 200 || !Array.isArray(ff_response.flights)) {
    logger.warn(
      `query_flights_batch: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}, url=${redact_key(url)}`,
    );
    throw new FFApiError(
      `API request failed. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits },
    );
  }

  // Start from null, so the result has an entry for every requested player.
  // An entry for another ID, or one that is not an object, is ignored. A trip
  // that is not an object reads as no trip.
  const result = new Map<PlayerId, Flight | null>(
    targets.map((id) => [id, null]),
  );
  const requested = new Set<unknown>(targets);
  for (const entry of ff_response.flights as unknown[]) {
    if (!is_object<FlightsBatchSuccess["flights"][number]>(entry)) continue;
    if (!requested.has(entry.player_id)) continue;
    result.set(
      entry.player_id as PlayerId,
      is_object<Flight>(entry.current) ? (entry.current as Flight) : null,
    );
  }

  return { result, blank: false, limits: limits };
};

export type FFTarget = {
  player_id: number;
  name: string;
  level: number;
  fair_fight: number;
  bss_public: number;
  bss_public_timestamp: number;
  bs_estimate: number;
  bs_estimate_human: string;
  last_action: number;
  source: string;
};

export type FFTargetsResponse = {
  parameters: {
    key: string;
    preset: string | null;
    minlevel: number;
    maxlevel: number;
    inactiveonly: number;
    minff: number;
    maxff: number;
    limit: number;
    factionless: number;
    generated_at: number;
  };
  targets: FFTarget[];
};

export type FFTargetsQueryParams = {
  minlevel?: number | null;
  maxlevel?: number | null;
  minff?: number | null;
  maxff?: number | null;
  inactiveonly?: number | null; // 0 or 1
  factionless?: number | null; // 0 or 1
  limit?: number | null;
};

export const query_targets = async (
  key: TornApiKey,
  params: FFTargetsQueryParams,
  requester: typeof gmRequest = gmRequest,
): Promise<FFTargetsResponse> => {
  logger.debug("Calling query_targets with arguments", { params });
  const query = new URLSearchParams([["key", key]]);
  if (params.minlevel !== undefined && params.minlevel !== null) {
    query.append("minlevel", params.minlevel.toString());
  }
  if (params.maxlevel !== undefined && params.maxlevel !== null) {
    query.append("maxlevel", params.maxlevel.toString());
  }
  if (params.minff !== undefined && params.minff !== null) {
    query.append("minff", params.minff.toString());
  }
  if (params.maxff !== undefined && params.maxff !== null) {
    query.append("maxff", params.maxff.toString());
  }
  if (params.inactiveonly !== undefined && params.inactiveonly !== null) {
    query.append("inactiveonly", params.inactiveonly.toString());
  }
  if (params.factionless !== undefined && params.factionless !== null) {
    query.append("factionless", params.factionless.toString());
  }
  if (params.limit !== undefined && params.limit !== null) {
    query.append("limit", params.limit.toString());
  }

  const url = `${FF_SCOUTER_BASE_URL}/get-targets?${query.toString()}`;
  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    throw new Error("Empty response from get-targets");
  }

  if (resp.status !== 200) {
    let errMessage = `API request failed with HTTP ${resp.status}`;
    try {
      const errJson = JSON.parse(resp.responseText);
      if (errJson?.error) {
        errMessage = errJson.error;
      }
    } catch {}
    throw new Error(errMessage);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(resp.responseText);
  } catch {
    parsed = undefined;
  }
  if (!is_object<{ error: unknown }>(parsed)) {
    throw new Error(
      `Unexpected response from get-targets. HTTP status code: ${resp.status}`,
    );
  }
  if (parsed.error) {
    throw new Error(String(parsed.error));
  }
  return parsed as FFTargetsResponse;
};

/**
 * Bounty Board seller endpoints (OpenAPI spec v1.9.0, "Bounty Board" tag).
 * Types mirror the spec's component schemas of the same names.
 */

export type BountyTier = {
  price_per_hit: number;
  quantity_remaining: number;
};

// Cached Torn status the backend attaches to board targets and members
// (spec v1.15.0), refreshed about once a minute. Null fields mean not checked
// yet; the fields are also absent from older responses, which means the same.
export type BountyTargetStatus = {
  state: string | null;
  description: string | null;
  until: TornTimestampSec | null;
};

export type BountyBoardMember = {
  player_id: PlayerId;
  name: string;
  estimate: number | null;
  estimate_available: boolean;
  status?: BountyTargetStatus | null;
  status_last_checked?: TornTimestampSec | null;
};

export type BountyBoardTarget = {
  // Set for player targets, null/absent for faction targets
  target_player_id?: PlayerId | null;
  // Faction-target-only fields, null/absent for player targets
  target_faction_id?: number | null;
  target_faction_name?: string | null;
  target_faction_tag?: string | null;
  member_count?: number | null;
  // Present for faction targets; capped by the board member limit
  members?: BountyBoardMember[] | null;
  members_truncated?: boolean | null;
  all_members_stronger?: boolean | null;
  target_name: string;
  // Player targets only
  estimate?: number | null;
  estimate_available?: boolean | null;
  status?: BountyTargetStatus | null;
  status_last_checked?: TornTimestampSec | null;
  tiers: BountyTier[];
  max_price_per_hit: number;
  // For faction targets this is the single shared pool across all members
  total_remaining: number;
  first_activated_at: number;
  updated_at: number;
  disabled: boolean;
  disabled_reason: "buyer" | "target" | "member" | null;
};

export type BountyBoard = {
  targets: BountyBoardTarget[];
  seller: {
    player_id: PlayerId;
    estimate: number | null;
  };
  generated_at: number;
};

export type BountyPendingClaim = {
  claim_id: number;
  // Optional hints supplied at claim submission, stored for display only
  target_player_id: PlayerId | null;
  target_faction_id: number | null;
  target_name: string;
  state: string;
  successful_checks: number;
  required_checks: number;
  failed_attempts: number;
  last_failure_reason: string | null;
  credited_hits: number;
  created_at: number;
};

export type BountyRecentHit = {
  hit_id: number;
  target_player_id: PlayerId;
  target_faction_id?: number | null;
  target_name: string;
  reward_amount: number;
  credited_at: number;
  payout_status: "queued" | "pending" | "paid" | "cancelled";
  payment_reference: string | null;
  paid_at: number | null;
};

export type BountyClaimHistoryEntry = {
  claim_id: number;
  target_player_id: PlayerId | null;
  target_faction_id?: number | null;
  target_name: string;
  state: string;
  successful_checks: number;
  required_checks: number;
  credited_hits: number;
  created_at: number;
  completed_at: number | null;
};

export type BountyClaims = {
  pending_claims: BountyPendingClaim[];
  recent_hits: BountyRecentHit[];
  claim_history: BountyClaimHistoryEntry[];
};

export type BountySellerBoardResponse = {
  board: BountyBoard;
  claims: BountyClaims;
};

export type BountyPolicyAcceptResponse = {
  ok: boolean;
  player_id: PlayerId;
  tool: string;
  policy_version: number;
};

export type BountyClaimSummary = {
  id: number;
  target_player_id: PlayerId | null;
  target_faction_id: number | null;
  state: string;
  successful_checks: number;
  required_checks: number;
  credited_hits: number;
};

export type BountyClaimCreateResponse = {
  claim: BountyClaimSummary;
  claims: BountyClaims;
};

export type FFApiBountyBoardResponse =
  | {
      result: BountySellerBoardResponse;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

// Shared parse/validate step for the bounty and OD Insurance endpoints:
// surfaces the API's code + message (consent 86, unregistered key 6, no open
// bounties 91, attacks access 87, rate limit 21 with retry_after_seconds) as
// FFApiError so UI slices can branch on them.
const parse_ff_response = <T>(
  resp: Tampermonkey.Response<object>,
  label: string,
  ok_statuses: number[] = [200],
): { result: T; limits?: FFApiRateLimits } => {
  const limits = parse_limit_headers(resp.responseHeaders);
  let parsed: T | FFError | null;
  try {
    parsed = JSON.parse(resp.responseText);
  } catch {
    logger.warn(
      `${label}: unparseable response. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}`,
    );
    throw new FFApiError(
      `API request failed. Couldn't parse response. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits, ff_http_status: resp.status },
    );
  }
  if (parsed == null) {
    // Shouldn't happen
    logger.warn(`${label}: null response after parse. status=${resp.status}`);
    throw new FFApiError(
      `API request failed. Response not set. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits, ff_http_status: resp.status },
    );
  }

  const maybe_error = parsed as FFError;
  if (maybe_error.code !== undefined) {
    throw new FFApiError(
      `API request failed. Error: ${maybe_error.error}; Code: ${maybe_error.code}`,
      {
        ff_api_error: maybe_error,
        ff_api_limits: limits,
        ff_http_status: resp.status,
      },
    );
  }

  if (!ok_statuses.includes(resp.status)) {
    logger.warn(
      `${label}: unexpected HTTP status. status=${resp.status}, body=${resp.responseText?.slice(0, 200)}`,
    );
    throw new FFApiError(
      `API request failed. HTTP status code: ${resp.status}`,
      { ff_api_limits: limits, ff_http_status: resp.status },
    );
  }

  return { result: parsed as T, limits };
};

export const make_bounty_board_url = (key: TornApiKey) => {
  const query = new URLSearchParams([["key", key]]);
  return `${FF_SCOUTER_BASE_URL}/bounties/seller/board?${query.toString()}`;
};

export const query_bounty_seller_board = async (
  key: TornApiKey,
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiBountyBoardResponse> => {
  logger.debug("Calling query_bounty_seller_board");
  const url = make_bounty_board_url(key);

  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    return { blank: true };
  }

  const { result, limits } = parse_ff_response<BountySellerBoardResponse>(
    resp,
    "query_bounty_seller_board",
  );
  return { result, blank: false, limits };
};

export type FFApiBountyPolicyAcceptResponse =
  | {
      result: BountyPolicyAcceptResponse;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

// First POSTs to FFScouter from the script: both bounty POSTs go through
// gmRequest's dual dispatch (ADR 0001), which routes POST to PDA_httpPost in
// Torn PDA and GM_xmlhttpRequest elsewhere. The key travels in the JSON body
// per the spec, not as a query param like the GET endpoints.
const post_bounty_json = (
  url: string,
  body: object,
  requester: typeof gmRequest,
) => {
  return requester({
    method: "POST",
    url: url,
    headers: { "Content-Type": "application/json" },
    data: JSON.stringify(body),
  });
};

// The Bounty Board Data Policy and Rules the consent UI links to and
// accept_bounty_seller_policy records acceptance of. Torn's rules require
// scripts to link each feature's data policy.
export const BOUNTY_POLICY_URL = "https://ffscouter.com/claim-bounties";

export const accept_bounty_seller_policy = async (
  key: TornApiKey,
  i_have_read_rules_and_data_policy: boolean,
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiBountyPolicyAcceptResponse> => {
  logger.debug("Calling accept_bounty_seller_policy");
  const url = `${FF_SCOUTER_BASE_URL}/bounties/seller/policy/accept`;

  const resp = await post_bounty_json(
    url,
    { key, i_have_read_rules_and_data_policy },
    requester,
  );

  if (!resp) {
    return { blank: true };
  }

  const { result, limits } = parse_ff_response<BountyPolicyAcceptResponse>(
    resp,
    "accept_bounty_seller_policy",
  );
  return { result, blank: false, limits };
};

export type FFApiBountyClaimResponse =
  | {
      result: BountyClaimCreateResponse;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

// The script author's Torn player ID, sent as referrer_player_id on every
// claim — the API's sanctioned developer-commission mechanism (unapproved
// values are ignored server-side), disclosed in the script's description.
export const BOUNTY_REFERRER_PLAYER_ID: PlayerId = 3354782;

// At most one of the two target hints — a claim names a specific player or a
// specific faction, never both. Hints are display-only server-side, so a
// claim with no hint (null/undefined) is still valid and must go through.
export type BountyClaimTarget =
  | { target_player_id: PlayerId; target_faction_id?: undefined }
  | { target_faction_id: number; target_player_id?: undefined };

export const submit_bounty_seller_claim = async (
  key: TornApiKey,
  target?: BountyClaimTarget | null,
  referrer_player_id: PlayerId = BOUNTY_REFERRER_PLAYER_ID,
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiBountyClaimResponse> => {
  logger.debug("Calling submit_bounty_seller_claim", { target });
  // The POST is authoritative and must never be blocked by hint problems:
  // an uncertain target means submitting hintless, and contradictory hints
  // (both set — a caller bug the types should prevent) are dropped rather
  // than failing the claim.
  let hint = {};
  if (target?.target_player_id != null && target?.target_faction_id != null) {
    logger.warn(
      "submit_bounty_seller_claim: both target hints set; submitting without hints",
    );
  } else if (target?.target_player_id != null) {
    hint = { target_player_id: target.target_player_id };
  } else if (target?.target_faction_id != null) {
    hint = { target_faction_id: target.target_faction_id };
  }

  const url = `${FF_SCOUTER_BASE_URL}/bounties/seller/claims`;
  // Always carries referrer_player_id and never monitoring_started_at — the
  // server anchors monitoring itself.
  const body = { key, ...hint, referrer_player_id };

  const resp = await post_bounty_json(url, body, requester);

  if (!resp) {
    return { blank: true };
  }

  // 200 = existing open claim reused, 201 = claim created
  const { result, limits } = parse_ff_response<BountyClaimCreateResponse>(
    resp,
    "submit_bounty_seller_claim",
    [200, 201],
  );
  return { result, blank: false, limits };
};

// OD Insurance: a paid ffscouter.com service. Players send Xanax with a plan
// message to the service manager and get paid out in Xanax on an overdose.
// The plans endpoint is public (no key) and rate-limited to 30/min per IP;
// its only documented error is 429 code 21 (spec 1.22.0).
export type OdInsurancePlanPayment = {
  // null when the service has no manager configured: the plan is not payable
  recipient_player_id: PlayerId | null;
  recipient_name: string | null;
  xanax_quantity: number;
  // The exact item message to send with the Xanax, e.g. "insurance:ecstasy"
  message: string;
};

// The Torn item a plan covers (spec 1.21.0). The spec allows null members:
// 1.21.0 sent nulls until the service backfilled each plan, and 1.22.0 says
// plans always set them. A plan with a null item_id still lists in the
// modal, but no item row gets a button for it.
export type OdInsuranceCoveredItem = {
  item_id: number | null;
  name: string | null;
};

export type OdInsurancePlan = {
  name: string;
  plan_key: string;
  xanax_quantity: number;
  // Whole-number cap; 1 means the exact quantity only
  max_multiplier: number;
  duration_seconds: number;
  duration_label: string;
  standard_payout_xanax: number;
  overdose_payout_xanax: number;
  covered_item: OdInsuranceCoveredItem;
  payment: OdInsurancePlanPayment;
};

export type OdInsurancePlansResponse = {
  manager_player_id: PlayerId | null;
  manager_name: string | null;
  plans: OdInsurancePlan[];
};

export type FFApiOdInsurancePlansResponse =
  | {
      result: OdInsurancePlansResponse;
      blank: false;
      limits?: FFApiRateLimits;
    }
  | {
      blank: true;
    };

// The OD Insurance guide on ffscouter.com: how the service works and what it
// pays. The modal links it, as Torn's rules ask scripts to link each
// feature's terms.
export const OD_INSURANCE_GUIDE_URL =
  "https://ffscouter.com/guides/od-insurance";

export const make_od_insurance_plans_url = () => {
  return `${FF_SCOUTER_BASE_URL}/od-insurance/plans`;
};

const is_int = (v: unknown): v is number => Number.isInteger(v);
const is_str = (v: unknown): v is string => typeof v === "string";
const is_nullable = <T>(v: unknown, check: (v: unknown) => v is T) =>
  v === null || check(v);

// The UI prints every one of these fields, so a plan missing one would show
// "undefined Xanax" or copy an empty message. A null recipient is allowed
// here (the spec permits it); the feature decides what an unpayable plan
// means.
export const is_od_insurance_plan = (v: unknown): v is OdInsurancePlan => {
  if (typeof v !== "object" || v === null) return false;
  const plan = v as { [K in keyof OdInsurancePlan]?: unknown };
  const payment = plan.payment as
    | { [K in keyof OdInsurancePlanPayment]?: unknown }
    | null
    | undefined;
  const covered = plan.covered_item as
    | { [K in keyof OdInsuranceCoveredItem]?: unknown }
    | null
    | undefined;
  return (
    is_str(plan.name) &&
    is_str(plan.plan_key) &&
    is_int(plan.xanax_quantity) &&
    is_int(plan.max_multiplier) &&
    is_int(plan.duration_seconds) &&
    is_str(plan.duration_label) &&
    is_int(plan.standard_payout_xanax) &&
    is_int(plan.overdose_payout_xanax) &&
    typeof covered === "object" &&
    covered !== null &&
    is_nullable(covered.item_id, is_int) &&
    is_nullable(covered.name, is_str) &&
    typeof payment === "object" &&
    payment !== null &&
    is_nullable(payment.recipient_player_id, is_int) &&
    is_nullable(payment.recipient_name, is_str) &&
    is_int(payment.xanax_quantity) &&
    is_str(payment.message) &&
    payment.message !== ""
  );
};

export const query_od_insurance_plans = async (
  requester: typeof gmRequest = gmRequest,
): Promise<FFApiOdInsurancePlansResponse> => {
  logger.debug("Calling query_od_insurance_plans");
  const url = make_od_insurance_plans_url();

  const resp = await requester({
    method: "GET",
    url: url,
  });

  if (!resp) {
    return { blank: true };
  }

  const { result, limits } = parse_ff_response<OdInsurancePlansResponse>(
    resp,
    "query_od_insurance_plans",
  );
  if (!Array.isArray(result.plans)) {
    throw new FFApiError("API request failed. Response has no plans list.", {
      ff_api_limits: limits,
      ff_http_status: resp.status,
    });
  }

  // One malformed plan drops only itself, so the rest stay buyable.
  const plans = result.plans.filter((plan: unknown) => {
    if (is_od_insurance_plan(plan)) return true;
    logger.warn("query_od_insurance_plans: dropping malformed plan", plan);
    return false;
  });

  return {
    result: {
      manager_player_id: is_int(result.manager_player_id)
        ? result.manager_player_id
        : null,
      manager_name: is_str(result.manager_name) ? result.manager_name : null,
      plans,
    },
    blank: false,
    limits,
  };
};
