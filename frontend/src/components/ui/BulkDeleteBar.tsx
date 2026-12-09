import { useEffect, useRef } from 'react'
import { Button } from './Button'

export function SelectAllCheckbox({
  checked,
  indeterminate,
  disabled,
  onChange,
}: {
  checked: boolean
  indeterminate: boolean
  disabled?: boolean
  onChange: () => void
}) {
  const ref = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label="Chọn tất cả dòng trên trang này"
      className="size-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40"
    />
  )
}

export function RowCheckbox({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onChange: () => void
}) {
  return (
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label={label}
      className="size-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-35"
    />
  )
}

export function BulkDeleteBar({
  count,
  deleting,
  onClear,
  onDelete,
}: {
  count: number
  deleting: boolean
  onClear: () => void
  onDelete: () => void
}) {
  if (count === 0) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/90 px-4 py-2.5 text-sm shadow-2xs">
      <div className="flex items-center gap-2 text-red-800">
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
          {count}
        </span>
        <span className="font-medium">Đã chọn {count} mục</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={onClear}
          className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-white/80 hover:text-slate-900 disabled:opacity-50"
        >
          Bỏ chọn
        </button>
        <Button
          type="button"
          variant="danger"
          loading={deleting}
          onClick={onDelete}
          className="px-3 py-1.5 text-xs"
        >
          Xoá đã chọn ({count})
        </Button>
      </div>
    </div>
  )
}
