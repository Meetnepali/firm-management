import type { Book, Voucher, VoucherDraft, VoucherSaveRequest } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { invalidateFirm } from "./invalidate";
import { keys } from "./keys";

export const vouchersQuery = (firmId: string, book?: Book) => queryOptions({ queryKey: keys.voucherList(firmId, book ?? null), queryFn: () => api.vouchers.list(firmId, book ? { book } : {}) });

/** Vouchers of the cash or bank book (both when no book is given), cancelled ones included, in entry order. */
export const useVouchers = (book?: Book): Voucher[] => useSuspenseQuery(vouchersQuery(useFirmId(), book)).data;

/** One voucher of a book, with its revisions; undefined for an unknown or empty id (a new voucher). */
export const useVoucher = (book: Book, id: string | null | undefined): Voucher | undefined =>
  useSuspenseQuery({ ...vouchersQuery(useFirmId(), book), select: (vouchers: Voucher[]) => vouchers.find((v) => v.id === id) }).data;

export const saveVouchersMutation = (firmId: string) => ({
  mutationFn: (requests: VoucherSaveRequest[]) => api.vouchers.save(firmId, requests),
  onSuccess: () => invalidateFirm(firmId),
});

export const saveVoucherMutation = (firmId: string) => ({
  mutationFn: async ({ id, draft }: { id?: string; draft: VoucherDraft }): Promise<Voucher> => {
    const [voucher] = await api.vouchers.save(firmId, [{ id, draft }]);
    if (!voucher) throw new Error("Voucher was not saved");
    return voucher;
  },
  onSuccess: () => invalidateFirm(firmId),
});

export const cancelVoucherMutation = (firmId: string) => ({ mutationFn: (id: string) => api.vouchers.cancel(firmId, id), onSuccess: () => invalidateFirm(firmId) });
export const deleteVoucherMutation = (firmId: string) => ({ mutationFn: (id: string) => api.vouchers.remove(firmId, id), onSuccess: () => invalidateFirm(firmId) });
export const setVoucherAuditedMutation = (firmId: string) => ({
  mutationFn: ({ id, audited }: { id: string; audited: boolean }) => api.vouchers.setAudited(firmId, id, audited),
  onSuccess: () => invalidateFirm(firmId),
});

/**
 * Batch save (quick grid): items with an `id` are modified, the others created and numbered in order.
 * All or nothing; rejects with an `ApiError` whose `fields` paths start with `items[n].`.
 */
export const useSaveVouchers = () => useMutation(saveVouchersMutation(useFirmId()));

/** Save one voucher: `{ draft }` creates, `{ id, draft }` modifies. Resolves to the saved voucher. */
export const useSaveVoucher = () => useMutation(saveVoucherMutation(useFirmId()));

/** Cancel a posted voucher: it stays in the list, marked cancelled, and posts nothing. */
export const useCancelVoucher = () => useMutation(cancelVoucherMutation(useFirmId()));

/** Remove a voucher altogether; its number is not reused. */
export const useDeleteVoucher = () => useMutation(deleteVoucherMutation(useFirmId()));

/** Set or remove the audited flag: `{ id, audited }`. */
export const useSetVoucherAudited = () => useMutation(setVoucherAuditedMutation(useFirmId()));
