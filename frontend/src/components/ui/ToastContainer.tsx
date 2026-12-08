import { useToastStore, type ToastVariant } from '../../stores/toastStore'

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconBox: string; closeBtn: string }
> = {
  success: {
    container: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    iconBox: 'bg-emerald-100 text-emerald-700',
    closeBtn: 'text-emerald-600 hover:bg-emerald-100 hover:text-emerald-800',
  },
  error: {
    container: 'border-red-300 bg-red-50 text-red-900',
    iconBox: 'bg-red-100 text-red-700',
    closeBtn: 'text-red-600 hover:bg-red-100 hover:text-red-800',
  },
  info: {
    container: 'border-sky-300 bg-sky-50 text-sky-900',
    iconBox: 'bg-sky-100 text-sky-700',
    closeBtn: 'text-sky-600 hover:bg-sky-100 hover:text-sky-800',
  },
}

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
        aria-hidden="true"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    )
  }
  if (variant === 'error') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" x2="12" y1="8" y2="12" />
        <line x1="12" x2="12.01" y1="16" y2="16" />
      </svg>
    )
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  )
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed top-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
    >
      {toasts.map((item) => {
        const style = VARIANT_STYLES[item.variant]
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${style.container}`}
          >
            <span
              className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${style.iconBox}`}
            >
              <ToastIcon variant={item.variant} />
            </span>
            <p className="min-w-0 flex-1 text-sm leading-snug font-medium">{item.message}</p>
            <button
              type="button"
              onClick={() => remove(item.id)}
              aria-label="Đóng thông báo"
              className={`shrink-0 cursor-pointer rounded-md p-1 transition-colors ${style.closeBtn}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-3.5"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
