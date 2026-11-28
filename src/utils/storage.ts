import logger from "./logger";

const log = logger.child("storage");

export enum Time {
  Seconds = 1_000,
  Minutes = Seconds * 60,
  Hours = Minutes * 60,
  Days = Hours * 24,
  Weeks = Days * 7,
  Years = Days * 365,
}

/**
 * Storage class for managing localStorage with prefixed keys and expiration support
 */
export class Storage {
  /** Prefix added to all storage keys */
  private prefix;

  /**
   * Creates a new Storage instance
   * @param prefix - String prefix to prepend to all storage keys
   */
  constructor(prefix: string) {
    this.prefix = prefix;
  }

  /**
   * Stores a value in localStorage with optional expiration
   * @param key - The storage key
   * @param value - The value to store
   * @param expireConfig - Optional configuration for value expiration
   * @param expireConfig.amount - Number of time units until expiration
   * @param expireConfig.unit - Time unit to use for expiration
   */
  public set<T>(
    key: string,
    value: T,
    expireConfig?: {
      amount: number;
      unit: Time;
    },
  ): void {
    try {
      const item = {
        value,
        expiration: expireConfig
          ? Date.now() +
            expireConfig.amount * (expireConfig.unit || Time.Minutes)
          : null,
      };
      localStorage.setItem(this.prefix + key, JSON.stringify(item));
    } catch (error) {
      log.error(`Error storing item '${key}':`, error);
    }
  }

  /**
   * Retrieves a value from localStorage
   * Handles expiration checking and removal of expired items
   * @param key - The storage key
   * @returns The stored value, or null if not found or expired
   */
  public get<T>(key: string): T | null {
    try {
      const itemStr = localStorage.getItem(this.prefix + key);
      if (!itemStr) {
        return null;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(itemStr);
      } catch {
        parsed = undefined;
      }

      // A stored item is the object that set writes. Text that is not JSON,
      // and JSON that is not an object (such as `5`, `"x"`, or `[]`), are
      // both invalid (#93).
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed)
      ) {
        log.warn(`Key '${key}' has invalid JSON in it.`);

        this.remove(key);

        return null;
      }

      const item = parsed as { value?: T; expiration?: number | null };

      if (item.expiration && Date.now() > item.expiration) {
        this.remove(key);

        log.debug(`Key ${key} has expired.`);

        return null;
      }

      // An item with no `value` field reads as null. A stored null stays
      // null.
      return item.value === undefined ? null : item.value;
    } catch (error) {
      log.error(`Error retrieving item '${key}':`, error);
      return null;
    }
  }

  /**
   * Removes a value from localStorage
   * @param key - The storage key to remove
   */
  public remove(key: string): void {
    try {
      localStorage.removeItem(this.prefix + key);
    } catch (error) {
      log.error(`Error removing item [${key}]:`, error);
    }
  }

  /**
   * Checks if a key exists in localStorage and is not expired
   * @param key - The storage key to check
   * @returns True if the key exists and is not expired, false otherwise
   */
  public has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Clears all items with the current prefix from localStorage
   */
  public clearAll(): void {
    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith(this.prefix))
        .forEach((key) => {
          localStorage.removeItem(key);
        });
    } catch (error) {
      log.error("Error clearing storage:", error);
    }
  }
}

export default new Storage("ffscouterv3.");
