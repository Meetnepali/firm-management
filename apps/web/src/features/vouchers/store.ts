import type { Book, VoucherType } from "@fm/domain";
import { create } from "zustand";

export interface ListFilter {
  /** ISO yyyy-mm-dd */
  from: string;
  to: string;
  type: "all" | VoucherType;
}

interface VoucherListState {
  filters: Partial<Record<Book, ListFilter>>;
  selectedId: Partial<Record<Book, string | null>>;
  setFilter: (book: Book, filter: ListFilter) => void;
  select: (book: Book, id: string | null) => void;
  /** After a save: widen the filter just enough for the voucher to show, and select it. */
  reveal: (book: Book, voucher: { id: string; date: string; type: VoucherType }, fallback: ListFilter) => void;
}

/**
 * Client state of the two registers: the filters and the selected row, kept here so they survive going to
 * the form and back. The vouchers themselves live in the API cache (`useVouchers`).
 */
export const useVoucherList = create<VoucherListState>()((set) => ({
  filters: {},
  selectedId: {},
  setFilter: (book, filter) => set((s) => ({ filters: { ...s.filters, [book]: filter } })),
  select: (book, id) => set((s) => ({ selectedId: { ...s.selectedId, [book]: id } })),
  reveal: (book, voucher, fallback) =>
    set((s) => {
      const f = s.filters[book] ?? fallback;
      const filter: ListFilter = {
        from: voucher.date < f.from ? voucher.date : f.from,
        to: voucher.date > f.to ? voucher.date : f.to,
        type: f.type === "all" || f.type === voucher.type ? f.type : "all",
      };
      return { filters: { ...s.filters, [book]: filter }, selectedId: { ...s.selectedId, [book]: voucher.id } };
    }),
}));
