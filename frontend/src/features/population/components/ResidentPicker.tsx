import { useEffect, useId, useRef, useState } from 'react'
import { useResident, useResidents } from '../api'
import { formatDateVN, genderLabels, residentStatusLabels } from '../labels'
import type { Gender, Resident, ResidentStatus } from '../types'

type ResidentPickerProps = {
  label: string
  value: string
  onChange: (id: string, resident: Resident | null) => void
  required?: boolean
  error?: string
  placeholder?: string
  disabled?: boolean
  /** Only offer residents of this gender. */
  gender?: Gender
  /** Only offer residents with this status. */
  status?: ResidentStatus
  /** Resident ids that cannot be chosen (e.g. the resident being edited). */
  excludeIds?: string[]
}

/** Searchable resident chooser backed by the /residents search API. */
export function ResidentPicker({
  label,
  value,
  onChange,
  required = false,
  error,
  placeholder = 'Gõ họ tên hoặc số CCCD để tìm...',
  disabled = false,
  gender,
  status,
  excludeIds = [],
}: ResidentPickerProps) {
  const inputId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 250)
    return () => window.clearTimeout(t)
  }, [query])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const { data: selected } = useResident(value || null)
  const { data, isFetching } = useResidents(
    { search: debounced, gender, status, page: 1, pageSize: 20 },
    open,
  )
  const options = (data?.data ?? []).filter((r) => !excludeIds.includes(r.id))

  const choose = (r: Resident | null) => {
    onChange(r?.id ?? '', r)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className="space-y-1.5" ref={boxRef}>
      <label htmlFor={inputId} className="block text-[13px] font-semibold text-slate-700">
        {label} {required ? <span className="text-red-500">*</span> : null}
      </label>
      <div className="relative">
        {open ? (
          <input
            id={inputId}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
            }}
            placeholder={placeholder}
            className="h-[38px] w-full rounded-lg border border-primary-500 bg-white px-3 text-sm text-slate-900 ring-2 ring-primary-100 outline-none"
          />
        ) : (
          <button
            id={inputId}
            type="button"
            disabled={disabled}
            onClick={() => setOpen(true)}
            className={`flex h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:bg-slate-50 ${
              error ? 'border-red-400' : 'border-slate-300 hover:border-slate-400'
            }`}
          >
            <span className={`truncate ${selected ? 'text-slate-900' : 'text-slate-400'}`}>
              {selected
                ? `${selected.full_name}${selected.personal_id ? ` — ${selected.personal_id}` : ''}`
                : value
                  ? 'Đang tải...'
                  : '-- Chọn nhân khẩu --'}
            </span>
            {value && !disabled ? (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Bỏ chọn"
                onClick={(e) => {
                  e.stopPropagation()
                  choose(null)
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                ×
              </span>
            ) : (
              <span className="text-slate-400">▾</span>
            )}
          </button>
        )}

        {open ? (
          <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
            {isFetching && options.length === 0 ? (
              <p className="px-3 py-2 text-sm text-slate-500">Đang tìm...</p>
            ) : options.length === 0 ? (
              <p className="px-3 py-2 text-sm text-slate-500">Không tìm thấy nhân khẩu phù hợp.</p>
            ) : (
              options.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => choose(r)}
                  className={`block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-primary-50 ${
                    r.id === value ? 'bg-primary-50/70' : ''
                  }`}
                >
                  <span className="font-semibold text-slate-900">{r.full_name}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {genderLabels[r.gender]} · {formatDateVN(r.date_of_birth)}
                    {r.personal_id ? ` · ${r.personal_id}` : ''}
                    {r.status !== 'active' ? ` · ${residentStatusLabels[r.status]}` : ''}
                  </span>
                  {r.hamlet_name ? <span className="block text-xs text-slate-400">{r.hamlet_name}</span> : null}
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  )
}
