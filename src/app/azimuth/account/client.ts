/* Browser-side fetch helpers for the Azimuth account pages. */

export function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(
    new RegExp("(?:^|; )" + name + "=([^;]*)"),
  );
  return m ? decodeURIComponent(m[1]) : "";
}

export interface ApiResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T;
}

export async function api<T = Record<string, unknown>>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    csrf?: boolean;
  } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.csrf) headers["x-csrf-token"] = readCookie("az_csrf");

  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? "POST",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: "Can’t reach the server. Check your connection." } as T,
    };
  }

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data: data as T };
}
