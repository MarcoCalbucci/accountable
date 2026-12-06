import { useSyncExternalStore } from "react";

/** The backend answered, and said no. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** A message for each field that was refused. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

/** The backend didn't answer. */
export class UnreachableError extends Error {
  constructor() {
    super("Can't reach Accountable. Check that it's still running, then try again.");
  }
}

let reachable = true;
const listeners = new Set<() => void>();

function setReachable(value: boolean) {
  if (reachable === value) return;
  reachable = value;
  listeners.forEach((listener) => listener());
}

/** Whether the last request got an answer. */
export function useReachable(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => reachable,
  );
}

export async function request<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    setReachable(false);
    throw new UnreachableError();
  }

  // With the backend down, the proxy in front of it answers instead, with an error and no text.
  const isJson = response.headers.get("Content-Type")?.includes("application/json") ?? false;
  if (response.status >= 500 && !isJson && (await response.text()) === "") {
    setReachable(false);
    throw new UnreachableError();
  }
  setReachable(true);

  if (response.status === 204) return undefined as T;
  if (response.ok) return (await response.json()) as T;
  const problem = isJson ? ((await response.json()) as { detail?: unknown; fields?: Record<string, string> }) : {};
  const message = typeof problem.detail === "string" ? problem.detail : "Something went wrong. Try again.";
  throw new ApiError(message, response.status, problem.fields);
}
