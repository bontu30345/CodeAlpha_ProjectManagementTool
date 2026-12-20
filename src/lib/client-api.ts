export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
/** Unwraps the { data } / { error } envelope. status 0 = network failure. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...init.headers } });
  } catch {
    throw new ApiClientError(0, "NETWORK", "Can't reach the server. Check your connection and try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/api/auth") && typeof window !== "undefined") window.location.assign("/login");
    const d = json?.error?.details as Record<string, string[]> | undefined;
    const first = d && Object.values(d).flat()[0];
    throw new ApiClientError(res.status, json?.error?.code ?? "UNKNOWN", first ?? json?.error?.message ?? "Request failed");
  }
  return json.data as T;
}
