import { ApiError } from "@fm/domain";
import { seedBooks, seedDatabase, SEED_VERSION } from "./seed";
import type { Database, FirmBooks, FirmRecord } from "./types";

/**
 * The mock database: one JSON document `{ version, user, firms, books: { [firmId]: FirmBooks } }`,
 * loaded from and saved to localStorage after every write. Without localStorage (vitest, node) it
 * lives in memory. Stored data of another `SEED_VERSION` is discarded and re-seeded.
 */

export const DB_KEY = "fm-db";

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key),
};

const browserStore = (): KeyValueStore | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // storage blocked (e.g. a sandboxed frame)
  }
};

/** Where the document is kept: localStorage in the browser, a Map elsewhere. */
export const storage: KeyValueStore = browserStore() ?? memoryStore;

let cache: Database | null = null;

function load(): Database {
  try {
    const raw = storage.getItem(DB_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Database>;
      if (stored.version === SEED_VERSION && Array.isArray(stored.firms) && stored.books) return stored as Database;
    }
  } catch {
    // unreadable or corrupt: start again from the seed
  }
  return seedDatabase();
}

/** The live database object. Handlers change it in place and then call `commit()`. */
export const db = (): Database => (cache ??= load());

/** Persist the database after a write. */
export function commit(): void {
  try {
    storage.setItem(DB_KEY, JSON.stringify(db()));
  } catch {
    // quota exceeded or storage blocked: keep working from memory for this session
  }
}

/** Restore the seed: every firm, account, voucher and invoice entered since is gone. */
export function resetDb(): void {
  cache = seedDatabase();
  try {
    storage.removeItem(DB_KEY);
  } catch {
    // nothing stored, nothing to remove
  }
}

/** Forget the in-memory copy so the next read loads from storage again (what a page reload does). */
export function reloadDb(): void {
  cache = null;
}

export function firmOf(firmId: string): FirmRecord {
  const firm = db().firms.find((f) => f.id === firmId);
  if (!firm) throw new ApiError("NOT_FOUND", `Firm "${firmId}" does not exist`);
  return firm;
}

/** The books of a firm, created from the seed the first time they are asked for. */
export function booksOf(firmId: string): FirmBooks {
  const database = db();
  return (database.books[firmId] ??= seedBooks(firmOf(firmId)));
}

/** Name for audit trails: the signed-in user as the server knows it. */
export const currentUserName = (): string => db().user?.name ?? "Demo User";
