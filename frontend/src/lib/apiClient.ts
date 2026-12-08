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

/**
 * Thin fetch wrapper for the backend API. Attaches the access token and
 * normalises errors to ApiError. Token refresh will be added with the auth module.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const token = useAuthStore.getState().accessToken
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers })
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null)

  if (!res.ok) {
    if (isApiErrorBody(body)) {
      throw new ApiError(res.status, body.error.code, body.error.message)
    }
    throw new ApiError(res.status, 'UNKNOWN_ERROR', `Lỗi máy chủ (${res.status})`)
  }
  return body as T
}
