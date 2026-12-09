import type { AuthTokensResponse } from '../features/auth/types'
import { useAuthStore } from '../stores/authStore'

const API_BASE = '/api/v1'

export type ApiErrorBody = { error: { code: string; message: string } }

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false
  const err = (value as { error: unknown }).error
  return typeof err === 'object' && err !== null && 'code' in err && 'message' in err
}

// Single-flight refresh lock so parallel 401 requests trigger only one /auth/refresh call.
let refreshPromise: Promise<string | null> | null = null

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const refreshToken = useAuthStore.getState().refreshToken
    if (!refreshToken) {
      useAuthStore.getState().clearSession()
      return null
    }

    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!res.ok) {
        useAuthStore.getState().clearSession()
        return null
      }
      const json = (await res.json()) as { data: AuthTokensResponse }
      useAuthStore.getState().setSession(json.data)
      return json.data.access_token
    } catch {
      useAuthStore.getState().clearSession()
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

type RequestOptions = RequestInit & {
  skipAuthRefresh?: boolean
}

/**
 * Thin fetch wrapper for the backend API. Attaches the access token,
 * automatically refreshes expired tokens on 401, and normalises errors to ApiError.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuthRefresh = false, ...init } = options

  const send = async (token: string | null) => {
    const headers = new Headers(init.headers)
    headers.set('Accept', 'application/json')
    if (init.body && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json')
    }
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return fetch(`${API_BASE}${path}`, { ...init, headers })
  }

  let res = await send(useAuthStore.getState().accessToken)

  if (res.status === 401 && !skipAuthRefresh && useAuthStore.getState().refreshToken) {
    const newToken = await refreshAccessToken()
    if (newToken) {
      res = await send(newToken)
    }
  }

  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null)

  if (!res.ok) {
    if (isApiErrorBody(body)) {
      throw new ApiError(res.status, body.error.code, body.error.message)
    }
    throw new ApiError(res.status, 'UNKNOWN_ERROR', `Lỗi máy chủ (${res.status})`)
  }
  return body as T
}
