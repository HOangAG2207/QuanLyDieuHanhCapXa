import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { refreshAccessToken } from '../../lib/apiClient'
import { useAuthStore } from '../../stores/authStore'
import { toast } from '../../stores/toastStore'

type SSEEventPayload = {
  type?: string
  resource?: string
  role_code?: string
  user_id?: string
}

const RESOURCE_QUERY_KEYS: Record<string, ReadonlyArray<readonly string[]>> = {
  hamlets: [['hamlets'], ['system', 'dashboard-stats']],
  ethnicities: [['catalogs', 'ethnicities']],
  religions: [['catalogs', 'religions']],
  schools: [['schools']],
  school_levels: [['catalogs', 'school-levels'], ['schools']],
  school_types: [['catalogs', 'school-types'], ['schools']],
  residents: [['residents'], ['households'], ['system', 'dashboard-stats']],
  households: [['households'], ['residents'], ['system', 'dashboard-stats']],
  residences: [['residences'], ['residents'], ['system', 'dashboard-stats']],
  population_changes: [['population-changes'], ['residents'], ['system', 'dashboard-stats']],
  settings: [['system', 'public-settings']],
}

function sameStringSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const setB = new Set(b)
  return a.every((item) => setB.has(item))
}

/**
 * Keeps permissions, JWT, and all domain data queries synchronized in real time
 * via Server-Sent Events (/api/v1/events/stream), without requiring F5 or re-login.
 */
export function usePermissionSync(enabled: boolean) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled) return

    let disposed = false
    let controller: AbortController | null = null
    let retryTimer: number | null = null
    let retryDelayMs = 2000

    const handleDataEvent = (raw: string) => {
      let payload: SSEEventPayload = {}
      try {
        payload = JSON.parse(raw) as SSEEventPayload
      } catch {
        return
      }

      const keys = payload.resource ? RESOURCE_QUERY_KEYS[payload.resource] : undefined
      if (keys) {
        for (const queryKey of keys) {
          void queryClient.invalidateQueries({ queryKey })
        }
      }
      void queryClient.invalidateQueries({ queryKey: ['system', 'audit-logs'] })
    }

    const handlePermissionEvent = async (raw: string) => {
      let payload: SSEEventPayload = {}
      try {
        payload = JSON.parse(raw) as SSEEventPayload
      } catch {
        // Treat malformed payload as global permission refresh
      }

      void queryClient.invalidateQueries({ queryKey: ['roles'] })
      void queryClient.invalidateQueries({ queryKey: ['permissions'] })
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      void queryClient.invalidateQueries({ queryKey: ['system', 'audit-logs'] })

      const currentUser = useAuthStore.getState().user
      if (!currentUser) return

      const affectsCurrentUser =
        (!payload.user_id && !payload.role_code) ||
        (payload.user_id !== undefined && payload.user_id === currentUser.id) ||
        (payload.role_code !== undefined && currentUser.roles.includes(payload.role_code))

      if (!affectsCurrentUser) return

      const prevPermissions = currentUser.permissions
      const prevRoles = currentUser.roles
      const prevHamlets = currentUser.managed_hamlet_ids ?? []

      const newToken = await refreshAccessToken()
      if (!newToken || disposed) return

      const updatedUser = useAuthStore.getState().user
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })

      if (
        updatedUser &&
        (!sameStringSet(prevPermissions, updatedUser.permissions) ||
          !sameStringSet(prevRoles, updatedUser.roles) ||
          !sameStringSet(prevHamlets, updatedUser.managed_hamlet_ids ?? []))
      ) {
        toast.info('Phân quyền tài khoản vừa được cập nhật tự động.')
      }
    }

    const scheduleReconnect = () => {
      if (disposed) return
      retryTimer = window.setTimeout(() => {
        retryDelayMs = Math.min(retryDelayMs * 2, 15_000)
        void connect()
      }, retryDelayMs)
    }

    const connect = async () => {
      if (disposed) return
      let token = useAuthStore.getState().accessToken
      if (!token) return

      controller = new AbortController()
      try {
        let res = await fetch('/api/v1/events/stream', {
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
          signal: controller.signal,
        })

        if (res.status === 401) {
          token = await refreshAccessToken()
          if (!token || disposed) return
          res = await fetch('/api/v1/events/stream', {
            headers: {
              Accept: 'text/event-stream',
              Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
            signal: controller.signal,
          })
        }

        if (!res.ok || !res.body) {
          scheduleReconnect()
          return
        }

        retryDelayMs = 2000
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (!disposed) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const blocks = buffer.split(/\r?\n\r?\n/)
          buffer = blocks.pop() ?? ''

          for (const block of blocks) {
            if (!block.trim() || block.startsWith(':')) continue
            let eventType = 'message'
            const dataLines: string[] = []
            for (const line of block.split(/\r?\n/)) {
              if (line.startsWith('event:')) {
                eventType = line.slice(6).trim()
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim())
              }
            }
            const rawData = dataLines.join('\n')
            if (eventType === 'permissions_updated') {
              void handlePermissionEvent(rawData)
            } else if (eventType === 'data_updated') {
              handleDataEvent(rawData)
            }
          }
        }
      } catch {
        // Ignore AbortError on cleanup; reconnect on transient network errors
      }

      if (!disposed) {
        scheduleReconnect()
      }
    }

    void connect()

    return () => {
      disposed = true
      controller?.abort()
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer)
      }
    }
  }, [enabled, queryClient])
}
