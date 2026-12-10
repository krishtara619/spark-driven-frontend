import createClient, { type Middleware } from "openapi-fetch";

import type { components, paths } from "./schema";

export type { components, paths };
export type Schemas = components["schemas"];

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/** The console's session cookie is httpOnly; every state-changing call must also carry the CSRF header. */
const csrf: Middleware = {
  onRequest({ request }) {
    if (!SAFE.has(request.method)) request.headers.set("X-Spark-CSRF", "1");
    return request;
  },
};

export function makeClient(baseUrl = "") {
  const client = createClient<paths>({ baseUrl, credentials: "same-origin" });
  client.use(csrf);
  return client;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
    /** The parsed error body, for answers whose detail is an object (e.g. a 409 naming the existing row). */
    readonly body?: unknown,
  ) {
    super(detail);
  }
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Turns openapi-fetch's {data, error} into a value or a thrown ApiError with the server's detail. */
export async function unwrap<T>(call: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await call;
  if (response.ok) return data as T;
  const detail = (error as { detail?: unknown } | undefined)?.detail;
  throw new ApiError(response.status, typeof detail === "string" ? detail : response.statusText || "Request failed", error);
}
