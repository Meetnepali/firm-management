import { mockApi } from "@/mocks";
import type { ApiClient } from "./contract";

/**
 * The API the app talks to. This is the ONLY file that may import from `@/mocks`: to move to the real
 * server, point `api` at an HTTP implementation of `ApiClient` here and nothing else changes.
 */
export const api: ApiClient = mockApi;
