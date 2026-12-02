import {
  type ApiErrorResponse,
  type ApiResponse,
  type ApiSuccessResponse,
  ERROR_CODES,
  type ErrorCode,
  type PaginationMeta,
} from '@formula/shared';

import { t } from '@/locales';

import { env } from './env';

/** Кидається на кожну неуспішну відповідь api (і на помилки мережі). */
export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: ErrorCode,
    readonly details?: ApiErrorResponse['error']['details'],
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Пропустити тихе оновлення сесії при 401 (так роблять самі auth endpoints). */
  skipRefresh?: boolean;
}

// Кілька запитів можуть отримати 401 одночасно; вони мають ділити один виклик refresh,
// бо refresh token ротується, і другий виклик сприйняли б як крадіжку токена.
let refreshInFlight: Promise<boolean> | null = null;

/** Один раз оновлює session cookies. Його ж викликає завантаження файлів, яке не йде через `apiFetch`. */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(`${env.NEXT_PUBLIC_API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

async function send(path: string, options: ApiFetchOptions): Promise<Response> {
  const { body, skipRefresh: _skipRefresh, headers, ...init } = options;

  try {
    return await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
      ...init,
      // Сесія живе в httpOnly cookies, які ставить api.
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(t.errors.network, 0, ERROR_CODES.SERVICE_UNAVAILABLE);
  }
}

async function request<T>(path: string, options: ApiFetchOptions): Promise<ApiSuccessResponse<T>> {
  let response = await send(path, options);

  if (response.status === 401 && !options.skipRefresh && (await refreshSession())) {
    response = await send(path, options);
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (payload && payload.success) {
    return payload;
  }

  const error = payload && !payload.success ? payload.error : null;
  throw new ApiClientError(
    error?.message ?? response.statusText,
    response.status,
    error?.code ?? ERROR_CODES.INTERNAL,
    error?.details,
  );
}

/**
 * Типізована обгортка fetch для api Formula. Розпаковує `ApiSuccessResponse.data`, перетворює
 * `ApiErrorResponse` на `ApiClientError` і один раз непомітно оновлює протухлу сесію.
 * `path` відносно базового URL api, напр. `/auth/login`.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  return (await request<T>(path, options)).data;
}

/** Як `apiFetch`, але для endpoint із пагінацією: повертає елементи разом із meta пагінації. */
export async function apiFetchPage<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<{ items: T[]; meta: PaginationMeta }> {
  const payload = await request<T[]>(path, options);
  return {
    items: payload.data,
    meta: payload.meta ?? {
      page: 1,
      limit: payload.data.length,
      total: payload.data.length,
      totalPages: 1,
    },
  };
}
