import type { ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { useAuthStore } from '../../../stores/authStore'

/** Page title with the user's management scope, as on every population page. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: ReactNode
}) {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managed = user?.managed_hamlets ?? []
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {actions}
        <span className="text-xs font-medium text-slate-500">Phạm vi quản lý:</span>
        {isAdmin ? (
          <Badge color="indigo" dot>
            Toàn hệ thống
          </Badge>
        ) : managed.length > 0 ? (
          managed.map((h) => (
            <Badge key={h.id} color="blue">
              {h.name}
            </Badge>
          ))
        ) : (
          <Badge color="amber" dot>
            Chưa gán đơn vị
          </Badge>
        )}
      </div>
    </div>
  )
}

export function NoPermission({ module }: { module: string }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
      Bạn chưa được cấp quyền xem phân hệ <strong>{module}</strong>. Vui lòng liên hệ quản trị hệ
      thống.
    </div>
  )
}

const searchIcon = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-4"
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)

export type ActiveFilter = { key: string; label: string; onRemove: () => void }

/** Search box, filter button, reset and "add" button, with chips for active filters. */
export function ListToolbar({
  search,
  onSearch,
  placeholder,
  filters = [],
  onOpenFilters,
  onReset,
  onCreate,
  createLabel = '+ Thêm mới',
  extra,
}: {
  search: string
  onSearch: (v: string) => void
  placeholder: string
  filters?: ActiveFilter[]
  onOpenFilters?: () => void
  onReset: () => void
  onCreate?: () => void
  createLabel?: string
  extra?: ReactNode
}) {
  const hasAny = Boolean(search) || filters.length > 0
  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-72">
            <Input
              placeholder={placeholder}
              value={search}
              leftIcon={searchIcon}
              onChange={(e) => onSearch(e.target.value)}
              onClear={() => onSearch('')}
            />
          </div>
          {onOpenFilters ? (
            <button
              type="button"
              onClick={onOpenFilters}
              className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${
                filters.length > 0
                  ? 'border-primary-500 bg-primary-50/70 text-primary-700 hover:bg-primary-50'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
                aria-hidden="true"
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <span>Bộ lọc</span>
              {filters.length > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
                  {filters.length}
                </span>
              ) : null}
            </button>
          ) : null}
          {extra}
          {hasAny ? (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Đặt lại
            </button>
          ) : null}
        </div>
        {onCreate ? (
          <Button onClick={onCreate} className="shrink-0 whitespace-nowrap">
            {createLabel}
          </Button>
        ) : null}
      </div>
      {filters.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
          <span className="text-xs font-medium text-slate-500">Đang lọc:</span>
          {filters.map((f) => (
            <span
              key={f.key}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
            >
              {f.label}
              <button
                type="button"
                aria-label={`Bỏ lọc ${f.label}`}
                onClick={f.onRemove}
                className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** A titled card grouping form fields or details. */
export function Section({
  title,
  accent = 'primary',
  actions,
  children,
}: {
  title: string
  accent?: 'primary' | 'emerald' | 'indigo' | 'amber' | 'rose'
  actions?: ReactNode
  children: ReactNode
}) {
  const bar = {
    primary: 'bg-primary-600 text-primary-700',
    emerald: 'bg-emerald-600 text-emerald-700',
    indigo: 'bg-indigo-600 text-indigo-700',
    amber: 'bg-amber-500 text-amber-700',
    rose: 'bg-rose-500 text-rose-700',
  }[accent]
  const [barBg, textColor] = bar.split(' ')
  return (
    <section className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`h-4 w-1 rounded-full ${barBg}`} aria-hidden="true" />
          <h4 className={`text-xs font-bold tracking-wider uppercase ${textColor}`}>{title}</h4>
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** Label/value pair of a detail view. */
export function Field({
  label,
  children,
  wide = false,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-slate-900">{children ?? '—'}</dd>
    </div>
  )
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{children}</dl>
}

/** Table body row shown while loading, on error or when there is nothing to list. */
export function StateRow({ colSpan, children, error = false }: { colSpan: number; children: ReactNode; error?: boolean }) {
  return (
    <tr>
      <td colSpan={colSpan} className={`px-4 py-8 text-center ${error ? 'text-red-600' : 'text-slate-500'}`}>
        {children}
      </td>
    </tr>
  )
}

export const thClass = 'px-4 py-3'
export const theadClass =
  'border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase'
export const tableCardClass = 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs'

/** Two-choice toggle rendered as radio cards (e.g. Nam / Nữ). */
export function ChoiceCards<T extends string>({
  label,
  value,
  options,
  onChange,
  required = false,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  required?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <p className="block text-[13px] font-semibold text-slate-700">
        {label} {required ? <span className="text-red-500">*</span> : null}
      </p>
      <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, text]) => (
          <label
            key={v}
            className="flex h-[38px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50/60 has-[:checked]:text-primary-700"
          >
            <input
              type="radio"
              className="size-4 accent-primary-600"
              checked={value === v}
              onChange={() => onChange(v)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="inline-flex h-[38px] cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
      <input
        type="checkbox"
        className="size-4 accent-primary-600"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  )
}

/** Footer of a modal form: cancel + submit. */
export function FormActions({
  onCancel,
  submitLabel,
  loading,
}: {
  onCancel: () => void
  submitLabel: string
  loading?: boolean
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
      <Button type="button" variant="secondary" onClick={onCancel}>
        Huỷ
      </Button>
      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </div>
  )
}
