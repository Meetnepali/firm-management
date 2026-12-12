import { ApiError, type SavedView, type SavedViewInput, type StockFacts } from "@fm/domain";
import { booksOf, commit } from "../db";
import { stockFacts as stockFactsOf } from "../stock";

/** The raw stock facts; every figure of the analytics screens is calculated from them on the client. */
export const stockFacts = (firmId: string): StockFacts => stockFactsOf(booksOf(firmId));

export const listViews = (firmId: string): SavedView[] => booksOf(firmId).savedViews;

/** Save a view; one with the same name (ignoring case) is overwritten. The definition is opaque JSON. */
export function saveView(firmId: string, input: SavedViewInput): SavedView {
  const books = booksOf(firmId);
  const name = input.name.trim();
  if (!name) throw new ApiError("VALIDATION", "Give the view a name.", { name: "Give the view a name." });
  const existing = books.savedViews.find((v) => v.name.toLowerCase() === name.toLowerCase());
  let view: SavedView;
  if (existing) {
    existing.name = name;
    existing.definition = input.definition;
    view = existing;
  } else {
    view = { id: `view-${books.nextViewId++}`, name, definition: input.definition };
    books.savedViews.push(view);
  }
  commit();
  return view;
}

export function deleteView(firmId: string, id: string): void {
  const books = booksOf(firmId);
  const index = books.savedViews.findIndex((v) => v.id === id);
  if (index < 0) throw new ApiError("NOT_FOUND", `Saved view "${id}" does not exist`);
  books.savedViews.splice(index, 1);
  commit();
}
