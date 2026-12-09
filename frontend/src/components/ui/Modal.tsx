import { useEffect, type ReactNode } from 'react'

type ModalProps = {
  open: boolean
  title: string
  onClose: () => void
  maxWidthClass?: string
  fullHeight?: boolean
  bodyClassName?: string
  children: ReactNode
}

export function Modal({
  open,
  title,
  onClose,
  maxWidthClass = 'max-w-lg',
  fullHeight = false,
  bodyClassName,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`flex w-full ${maxWidthClass} ${
          fullHeight ? 'h-[92vh]' : ''
        } flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-gradient-to-r from-primary-50/80 via-slate-50 to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-5 w-1 rounded-full bg-primary-600" />
            <h3 id="modal-title" className="text-base font-bold text-slate-900">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            ✕
          </button>
        </div>
        <div
          className={
            bodyClassName ??
            (fullHeight
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50/70'
              : 'max-h-[82vh] overflow-y-auto bg-slate-50/70 px-5 py-4')
          }
        >
          {children}
        </div>
      </div>
    </div>
  )
}
