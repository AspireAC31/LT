import { auth } from '../auth';

export interface ApiErrorDetail {
  field?: string;
  target?: string;
  reason?: string;
  message: string;
  path?: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
  }
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
  durationMs: number;
}

export async function request<T>(
  baseUrl: string,
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth.token();
  if (init.auth !== false && token) headers.Authorization = `Bearer ${token}`;

  const started = performance.now();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', `No se pudo conectar con ${baseUrl}`);
  }
  const durationMs = Math.round(performance.now() - started);
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && init.auth !== false) auth.clear();
    throw new ApiError(
      res.status,
      data?.code ?? `HTTP_${res.status}`,
      data?.message ?? res.statusText,
      Array.isArray(data?.details) ? data.details : [],
    );
  }
  return { data: data as T, status: res.status, headers: res.headers, durationMs };
}
