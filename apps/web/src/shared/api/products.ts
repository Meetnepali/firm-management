import type { Product, ProductInput } from "@fm/domain";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { api } from "./client";
import { useFirmId } from "./firmId";
import { invalidateFirm } from "./invalidate";
import { keys } from "./keys";

export const productsQuery = (firmId: string) => queryOptions({ queryKey: keys.products(firmId), queryFn: () => api.products.list(firmId) });

/** The product master with live stock on hand (Q1, Q2) and stock value, in display order. */
export const useProducts = (): Product[] => useSuspenseQuery(productsQuery(useFirmId())).data;

/** One product from the product master; undefined for an unknown or empty id. */
export const useProduct = (productId: string | null | undefined): Product | undefined =>
  useSuspenseQuery({ ...productsQuery(useFirmId()), select: (products: Product[]) => products.find((p) => p.id === productId) }).data;

export const createProductMutation = (firmId: string) => ({
  mutationFn: (input: ProductInput) => api.products.create(firmId, input),
  onSuccess: () => invalidateFirm(firmId),
});

export const updateProductMutation = (firmId: string) => ({
  mutationFn: ({ id, patch }: { id: string; patch: Partial<ProductInput> }) => api.products.update(firmId, id, patch),
  onSuccess: () => invalidateFirm(firmId),
});

/** "New product". Rejects with an `ApiError` carrying field messages. */
export const useCreateProduct = () => useMutation(createProductMutation(useFirmId()));

/** Modify a product: `{ id, patch }`. */
export const useUpdateProduct = () => useMutation(updateProductMutation(useFirmId()));
