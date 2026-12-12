import type { Account, AccountInput } from "@fm/domain";
import type { Money } from "@fm/money";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { invalidateFirm } from "./invalidate";
import { keys } from "./keys";

export const accountsQuery = (firmId: string) => queryOptions({ queryKey: keys.accounts(firmId), queryFn: () => api.accounts.list(firmId) });

/** The account master with live closing balances (positive = Dr), in chart order. */
export const useAccounts = (): Account[] => useSuspenseQuery(accountsQuery(useFirmId())).data;

/** One account from the account master; undefined for an unknown or empty id. */
export const useAccount = (accountId: string | null | undefined): Account | undefined =>
  useSuspenseQuery({ ...accountsQuery(useFirmId()), select: (accounts: Account[]) => accounts.find((a) => a.id === accountId) }).data;

/** Live closing balance of an account (positive = Dr); "0.00" for an unknown or empty id. */
export const useAccountBalance = (accountId: string | null | undefined): Money => useAccount(accountId)?.balance ?? "0.00";

export const createAccountMutation = (firmId: string) => ({
  mutationFn: (input: AccountInput) => api.accounts.create(firmId, input),
  onSuccess: () => invalidateFirm(firmId),
});

export const updateAccountMutation = (firmId: string) => ({
  mutationFn: ({ id, patch }: { id: string; patch: Partial<AccountInput> }) => api.accounts.update(firmId, id, patch),
  onSuccess: () => invalidateFirm(firmId),
});

/** "New account". Rejects with an `ApiError` carrying field messages (name, gstin, openingBalance). */
export const useCreateAccount = () => useMutation(createAccountMutation(useFirmId()));

/** Modify an account: `{ id, patch }`. */
export const useUpdateAccount = () => useMutation(updateAccountMutation(useFirmId()));
