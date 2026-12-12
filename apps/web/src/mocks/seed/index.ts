import type { Database, FirmBooks, FirmRecord } from "../types";
import { adtonBooks } from "./adton";
import { defaultBooks } from "./defaultBooks";
import { SEED_FIRMS, SEED_OPENING_CASH } from "./firms";

export { BADGE_COLORS, SEED_FIRMS } from "./firms";
export { LICENCE } from "./common";

/**
 * Bump when the seed or the shape of the stored document changes: a browser that still holds data of
 * another version drops it and starts again from the seed.
 */
export const SEED_VERSION = 1;

/** Fresh books for a firm: the full sample books for Adton, the default chart of accounts for everyone else. */
export const seedBooks = (firm: FirmRecord): FirmBooks => (firm.id === "adton" ? adtonBooks(firm) : defaultBooks(firm, SEED_OPENING_CASH[firm.id] ?? "0.00"));

/** The database as it is before anything is entered. Books are created lazily, per firm, on first use. */
export const seedDatabase = (): Database => ({ version: SEED_VERSION, user: null, firms: structuredClone(SEED_FIRMS), books: {} });
