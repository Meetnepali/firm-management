import type { LoginInput } from "@fm/domain";
import { useMutation } from "@tanstack/react-query";
import { api } from "./client";

/** Sign in. Resolves to the user to put in the session; rejects with an `ApiError` carrying `fields.email` / `fields.password`. */
export const useLogin = () => useMutation({ mutationFn: (input: LoginInput) => api.auth.login(input) });

/** Tell the server the session is over (the session store clears the client side). */
export const useLogout = () => useMutation({ mutationFn: () => api.auth.logout() });
