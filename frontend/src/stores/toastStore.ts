import { create } from 'zustand'

export type ToastVariant = 'success' | 'error' | 'info'

export type ToastItem = {
  id: string
  variant: ToastVariant
  message: string
}

type ToastState = {
  toasts: ToastItem[]
  add: (variant: ToastVariant, message: string, durationMs?: number) => void
  remove: (id: string) => void
}

const DEFAULT_DURATION_MS = 4000
const MAX_TOASTS = 5

let nextToastId = 1

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  add: (variant, message, durationMs = DEFAULT_DURATION_MS) => {
    const id = `toast-${nextToastId++}`
    set((state) => ({
      toasts: [...state.toasts.slice(-(MAX_TOASTS - 1)), { id, variant, message }],
    }))
    if (durationMs > 0) {
      window.setTimeout(() => {
        get().remove(id)
      }, durationMs)
    }
  },
  remove: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}))

export const toast = {
  success: (message: string, durationMs?: number) =>
    useToastStore.getState().add('success', message, durationMs),
  error: (message: string, durationMs?: number) =>
    useToastStore.getState().add('error', message, durationMs),
  info: (message: string, durationMs?: number) =>
    useToastStore.getState().add('info', message, durationMs),
}
