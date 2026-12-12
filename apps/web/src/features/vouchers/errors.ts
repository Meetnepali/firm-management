import { isApiError } from "@fm/domain";

/** One message of a rejected save, placed where the API pointed: a batch item, a line of it, and the field. */
export interface PlacedError {
  /** Index in the batch that was sent (0 for a single voucher). */
  item: number;
  /** Index of the line inside the voucher, when the message is about one line. */
  line: number | null;
  /** "accountId", "amount", "tdsAmount", "date", "type", "lines", "bookAccountId" … */
  field: string;
  message: string;
}

const ITEM = /^items\[(\d+)\]\.(.*)$/;
const LINE = /^lines\[(\d+)\]\.(.*)$/;

/** `items[2].lines[0].amount` → item 2, line 0, field "amount". A path without `items[n].` belongs to item 0. */
export const placeFieldError = (path: string, message: string): PlacedError => {
  const item = ITEM.exec(path);
  const rest = item ? (item[2] ?? "") : path;
  const line = LINE.exec(rest);
  return { item: item ? Number(item[1]) : 0, line: line ? Number(line[1]) : null, field: line ? (line[2] ?? "") : rest, message };
};

/** Everything a rejected save said: the field messages placed, and the overall message. */
export const readSaveError = (error: unknown): { message: string; placed: PlacedError[] } => {
  if (!isApiError(error)) return { message: error instanceof Error ? error.message : "The voucher could not be saved.", placed: [] };
  return { message: error.message, placed: Object.entries(error.fields ?? {}).map(([path, message]) => placeFieldError(path, message)) };
};

/** Message of a failed cancel / delete / audit call. */
export const messageOf = (error: unknown, fallback: string): string => (error instanceof Error && error.message ? error.message : fallback);
