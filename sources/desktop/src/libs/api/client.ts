import { getConfig } from "./config";

/** Body lỗi backend trả về (common/response/Failure.java). */
interface ApiFailure {
  title?: string;
  status: number;
  detail?: string;
  errors?: Record<string, string>;
}

/** Body thành công backend trả về (common/response/Success.java). */
interface ApiSuccess<T> {
  success: true;
  msg: string | null;
  data: T;
}

/** Backend trả lỗi (4xx/5xx). `message` là `detail` của server; `errors` là lỗi theo từng trường. */
export class ApiError extends Error {
  readonly status: number;
  readonly errors?: Record<string, string>;

  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

/** Không gọi được máy chủ: server tắt, sai địa chỉ, mất mạng, quá thời gian chờ. */
export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Access token; có thì gửi header Authorization: Bearer. */
  token?: string;
  signal?: AbortSignal;
  accept?: string;
}

const TIMEOUT_MS = 15_000;

/** Gọi API backend, trả về `data` của Success; lỗi -> ApiError hoặc NetworkError. */
export async function requestRaw(path: string, { method = "GET", body, token, signal, accept = "application/json" }: RequestOptions = {}): Promise<Response> {
  const { api } = await getConfig();

  const headers: Record<string, string> = { Accept: accept };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${api.appUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : String(err));
  }

  if (!res.ok) {
    const payload: unknown = await res.json().catch(() => null);
    const failure = payload as ApiFailure | null;
    throw new ApiError(res.status, failure?.detail ?? failure?.title ?? res.statusText, failure?.errors);
  }
  return res;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await requestRaw(path, options);
  const payload: unknown = await res.json();
  return (payload as ApiSuccess<T>).data;
}
