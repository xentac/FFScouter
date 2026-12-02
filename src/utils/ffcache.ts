import type { DBSchema } from "idb";
import { IdbDatabase, type Migration, type Schedule } from "./idb";
import logger from "./logger";
import type {
  AnalyticsEntry,
  CachedFFData,
  CachedFlightData,
  FFData,
  PlayerFlightsResponse,
  PlayerId,
  Timestamp,
} from "./types";

const log = logger.child("storage");

export const STORES = {
  CACHE: "cache",
  FLIGHTS: "flights",
  ANALYTICS: "analytics",
  BOUNTY_BOARD: "bounty_board",
} as const;

// Bounty Board Cache rows, keyed by name ("board", "failure"). The value is
// opaque here — its shape belongs to BountyBoardCache.
export type BountyBoardEntry<T = unknown> = {
  key: string;
  value: T;
  expiry: Timestamp;
};

interface CacheDB extends DBSchema {
  [STORES.CACHE]: {
    key: PlayerId;
    value: CachedFFData;
    indexes: { expiry: number };
  };
  [STORES.FLIGHTS]: {
    key: PlayerId;
    value: CachedFlightData;
    indexes: { expiry: number };
  };
  [STORES.ANALYTICS]: {
    key: number;
    value: AnalyticsEntry;
    indexes: { timestamp: number };
  };
  [STORES.BOUNTY_BOARD]: {
    key: string;
    value: BountyBoardEntry;
    indexes: { expiry: number };
  };
}

export type { Schedule } from "./idb";

export type FFCacheOptions = {
  // The browser clock. Every expiry and timestamp in the cache reads it.
  now?: () => Timestamp;
  // Schedules the idle close of the database connection.
  schedule?: Schedule;
};

// The upgrade steps of ffscouter-cache. Older builds in other tabs open the
// same database, so a step never changes once it ships (ADR 0017).
const MIGRATIONS: ReadonlyMap<number, Migration<CacheDB>> = new Map([
  [
    1,
    (db, _) => {
      const store = db.createObjectStore(STORES.CACHE, {
        keyPath: "player_id",
      });
      store.createIndex("expiry", "expiry", {
        unique: false,
      });
    },
  ],
  [
    2,
    (db, _) => {
      const store = db.createObjectStore(STORES.FLIGHTS, {
        keyPath: "player_id",
      });
      store.createIndex("expiry", "expiry", {
        unique: false,
      });
    },
  ],
  [
    3,
    (db, _) => {
      const store = db.createObjectStore(STORES.ANALYTICS, {
        keyPath: "id",
        autoIncrement: true,
      });
      store.createIndex("timestamp", "timestamp", {
        unique: false,
      });
    },
  ],
  [
    4,
    (db, _) => {
      const store = db.createObjectStore(STORES.BOUNTY_BOARD, {
        keyPath: "key",
      });
      store.createIndex("expiry", "expiry", {
        unique: false,
      });
    },
  ],
]);

const DB_VERSION = 4;

export class FFCache {
  private now: () => Timestamp;
  private idb: IdbDatabase<CacheDB>;

  private cache_interval: number = 60 * 60 * 1000; // one hour cache
  private last_clean = 0;

  constructor(db_name: string, options: FFCacheOptions = {}) {
    this.now = options.now ?? Date.now;
    this.idb = new IdbDatabase<CacheDB>(db_name, {
      version: DB_VERSION,
      migrations: MIGRATIONS,
      schedule: options.schedule,
    });
  }

  open = () => this.idb.open();

  close = () => this.idb.close();

  delete_db = () => this.idb.delete_db();

  get = async (
    player_ids: PlayerId[],
  ): Promise<Map<PlayerId, CachedFFData | null>> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.CACHE, "readonly");

      // Issue all get requests in parallel
      const requests = player_ids.map((id) => tx.store.get(id));
      const entries = await Promise.all(requests);

      await tx.done;

      // Zip player_ids and entries without indexing
      const result = new Map<PlayerId, CachedFFData | null>();
      player_ids.forEach((id, idx) => {
        const value = entries[idx];
        result.set(id, !value || value.expiry <= this.now() ? null : value);
      });

      return result;
    } finally {
      this.idb.end_op();
    }
  };

  update = async (values: FFData[]): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.CACHE, "readwrite");

      const values_expiry = values.map((value) => {
        return {
          ...value,
          expiry: this.now() + this.cache_interval,
        };
      });

      const requests = values_expiry.map((value) => {
        return tx.store.put(value);
      });

      await Promise.all(requests);

      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  clean_expired = (force = false): Promise<void> => {
    const now = this.now();
    if (!force && now - this.last_clean < 60 * 60 * 1000) {
      return Promise.resolve();
    }
    this.last_clean = now;

    const runClean = async () => {
      const db = await this.idb.start_op();
      try {
        // Clean CACHE
        {
          const tx = db.transaction(STORES.CACHE, "readwrite");
          const index = tx.store.index("expiry");
          const range = IDBKeyRange.upperBound(this.now());
          const r = await index.getAllKeys(range);
          log.info(`Found ${r.length} expired values to delete from cache.`);
          await Promise.all(r.map((id) => tx.store.delete(id)));
          await tx.done;
        }

        // Clean FLIGHTS
        {
          const tx = db.transaction(STORES.FLIGHTS, "readwrite");
          const index = tx.store.index("expiry");
          const range = IDBKeyRange.upperBound(this.now());
          const r = await index.getAllKeys(range);
          log.info(`Found ${r.length} expired values to delete from flights.`);
          await Promise.all(r.map((id) => tx.store.delete(id)));
          await tx.done;
        }

        // Clean ANALYTICS
        {
          const tx = db.transaction(STORES.ANALYTICS, "readwrite");
          const index = tx.store.index("timestamp");
          const thirty_days_ago = this.now() - 30 * 24 * 60 * 60 * 1000;
          const range = IDBKeyRange.upperBound(thirty_days_ago);
          const r = await index.getAllKeys(range);
          log.info(
            `Found ${r.length} expired values to delete from analytics.`,
          );
          await Promise.all(r.map((id) => tx.store.delete(id)));
          await tx.done;
        }

        // Clean BOUNTY_BOARD
        {
          const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
          const index = tx.store.index("expiry");
          const range = IDBKeyRange.upperBound(this.now());
          const r = await index.getAllKeys(range);
          log.info(
            `Found ${r.length} expired values to delete from bounty_board.`,
          );
          await Promise.all(r.map((key) => tx.store.delete(key)));
          await tx.done;
        }
      } finally {
        this.idb.end_op();
      }
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      return new Promise<void>((resolve, reject) => {
        window.requestIdleCallback(() => {
          runClean().then(resolve, reject);
        });
      });
    }

    return runClean();
  };

  get_flight = async (
    player_id: PlayerId,
  ): Promise<CachedFlightData | null> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.FLIGHTS, "readonly");
      const entry = await tx.store.get(player_id);
      await tx.done;

      if (!entry || entry.expiry <= this.now()) {
        return null;
      }
      return entry as CachedFlightData;
    } finally {
      this.idb.end_op();
    }
  };

  update_flight = async (
    value: PlayerFlightsResponse,
    cache_interval = 60 * 1000,
  ): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.FLIGHTS, "readwrite");

      const value_expiry = {
        ...value,
        expiry: this.now() + cache_interval,
      };

      await tx.store.put(value_expiry);
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  delete_flight = async (player_id: PlayerId): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.FLIGHTS, "readwrite");
      await tx.store.delete(player_id);
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  get_bounty_board = async <T>(
    key: string,
  ): Promise<BountyBoardEntry<T> | null> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.BOUNTY_BOARD, "readonly");
      const entry = await tx.store.get(key);
      await tx.done;

      if (!entry || entry.expiry <= this.now()) {
        return null;
      }
      return entry as BountyBoardEntry<T>;
    } finally {
      this.idb.end_op();
    }
  };

  put_bounty_board = async <T>(
    key: string,
    value: T,
    expiry: Timestamp,
  ): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
      await tx.store.put({ key, value, expiry });
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  delete_bounty_board = async (key: string): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.BOUNTY_BOARD, "readwrite");
      await tx.store.delete(key);
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  add_analytics = async (
    entry: Omit<AnalyticsEntry, "id" | "timestamp">,
  ): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.ANALYTICS, "readwrite");
      const value: AnalyticsEntry = {
        ...entry,
        timestamp: this.now(),
      };
      await tx.store.add(value);
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  get_analytics = async (): Promise<AnalyticsEntry[]> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.ANALYTICS, "readonly");
      const res = await tx.store.getAll();
      await tx.done;
      return res as AnalyticsEntry[];
    } finally {
      this.idb.end_op();
    }
  };

  clear_analytics = async (): Promise<void> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.ANALYTICS, "readwrite");
      await tx.store.clear();
      await tx.done;
    } finally {
      this.idb.end_op();
    }
  };

  dump = async (): Promise<CachedFFData[]> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.CACHE, "readonly");

      const res = await tx.store.getAll();
      await tx.done;
      return res as CachedFFData[];
    } finally {
      this.idb.end_op();
    }
  };

  dump_flights = async (): Promise<CachedFlightData[]> => {
    const db = await this.idb.start_op();
    try {
      const tx = db.transaction(STORES.FLIGHTS, "readonly");
      const res = await tx.store.getAll();
      await tx.done;
      return res as CachedFlightData[];
    } finally {
      this.idb.end_op();
    }
  };
}
