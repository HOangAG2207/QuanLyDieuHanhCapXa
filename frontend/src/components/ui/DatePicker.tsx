import { useEffect, useId, useRef, useState } from 'react'

type DatePickerProps = {
  id?: string
  label?: string
  value?: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
  disabled?: boolean
}

const MONTH_NAMES = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
]

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const YEARS: number[] = []
for (let y = 2050; y >= 1900; y -= 1) {
  YEARS.push(y)
}

function parseISODate(value?: string): { year: number; month: number; day: number } | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2]) - 1
  const day = Number(m[3])
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  return { year, month, day }
}

function formatISO(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return `${year}-${mm}-${dd}`
}

function formatDisplayVN(value?: string): string {
  const parsed = parseISODate(value)
  if (!parsed) return ''
  const dd = String(parsed.day).padStart(2, '0')
  const mm = String(parsed.month + 1).padStart(2, '0')
  return `${dd}/${mm}/${parsed.year}`
}

type DayCell = {
  year: number
  month: number
  day: number
  inCurrentMonth: boolean
}

function buildCalendarGrid(viewYear: number, viewMonth: number): DayCell[] {
  const firstOfMonth = new Date(viewYear, viewMonth, 1)
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

  const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1
  const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear
  const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1
  const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear

  const cells: DayCell[] = []
  for (let i = startOffset - 1; i >= 0; i -= 1) {
    cells.push({
      year: prevYear,
      month: prevMonth,
      day: daysInPrevMonth - i,
      inCurrentMonth: false,
    })
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({ year: viewYear, month: viewMonth, day: d, inCurrentMonth: true })
  }
  let nextDay = 1
  while (cells.length < 42) {
    cells.push({
      year: nextYear,
      month: nextMonth,
      day: nextDay,
      inCurrentMonth: false,
    })
    nextDay += 1
  }
  return cells
}

export function DatePicker({
  id,
  label,
  value,
  onChange,
  error,
  placeholder = 'dd/mm/yyyy',
  disabled = false,
}: DatePickerProps) {
  const autoId = useId()
  const inputId = id ?? autoId

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState<number>(2026)
  const [viewMonth, setViewMonth] = useState<number>(0)
  const [todayISO, setTodayISO] = useState<string>('')
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const openPopover = () => {
    if (disabled) return
    const now = new Date()
    const currentISO = formatISO(now.getFullYear(), now.getMonth(), now.getDate())
    setTodayISO(currentISO)

    const parsed = parseISODate(value)
    if (parsed) {
      setViewYear(parsed.year)
      setViewMonth(parsed.month)
    } else {
      setViewYear(now.getFullYear())
      setViewMonth(now.getMonth())
    }

    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      const popoverHeight = 320
      const popoverWidth = 288
      const spaceBelow = window.innerHeight - rect.bottom
      const top =
        spaceBelow < popoverHeight && rect.top > popoverHeight
          ? Math.max(8, rect.top - popoverHeight - 6)
          : Math.min(window.innerHeight - popoverHeight - 8, rect.bottom + 6)
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - popoverWidth - 8)
      setPopoverPos({ top, left })
    }

    setOpen(true)
  }

  useEffect(() => {
    if (!open) return

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => Math.max(1900, y - 1))
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => Math.min(2050, y + 1))
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectCell = (cell: DayCell) => {
    onChange(formatISO(cell.year, cell.month, cell.day))
    setOpen(false)
  }

  const handleToday = () => {
    const now = new Date()
    onChange(formatISO(now.getFullYear(), now.getMonth(), now.getDate()))
    setOpen(false)
  }

  const handleClear = () => {
    onChange('')
    setOpen(false)
  }

  const displayText = formatDisplayVN(value)
  const cells = open ? buildCalendarGrid(viewYear, viewMonth) : []

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-[13px] font-semibold text-slate-700">
          {label.endsWith(' *') ? (
            <>
              {label.slice(0, -2)} <span className="text-red-500">*</span>
            </>
          ) : (
            label
          )}
        </label>
      ) : null}

      <button
        ref={triggerRef}
        id={inputId}
        type="button"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openPopover())}
        className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-sm shadow-xs transition-colors focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 ${
          error
            ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:bg-white focus:ring-red-200'
            : 'border-slate-300 bg-white hover:border-primary-400 focus:border-primary-500 focus:ring-primary-100'
        }`}
      >
        <span className={displayText ? 'text-slate-900' : 'text-slate-400'}>
          {displayText || placeholder}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 shrink-0 text-slate-400"
          aria-hidden="true"
        >
          <path d="M8 2v4" />
          <path d="M16 2v4" />
          <rect width="18" height="18" x="3" y="4" rx="2" />
          <path d="M3 10h18" />
        </svg>
      </button>

      {error ? <p className="text-xs text-red-600">{error}</p> : null}

      {open ? (
        <div
          ref={popoverRef}
          style={{ top: popoverPos.top, left: popoverPos.left }}
          className="fixed z-[70] w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl ring-1 ring-slate-900/5"
        >
          {/* Month & Year controls */}
          <div className="mb-2.5 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              title="Tháng trước"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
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
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Chọn tháng"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-primary-500 focus:outline-none"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Chọn năm"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-primary-500 focus:outline-none"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              title="Tháng sau"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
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
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-500">
            {WEEKDAYS.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
            {cells.map((cell) => {
              const iso = formatISO(cell.year, cell.month, cell.day)
              const isSelected = value === iso
              const isToday = todayISO === iso

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => handleSelectCell(cell)}
                  className={`flex h-8 w-full cursor-pointer items-center justify-center rounded-md transition-colors ${
                    isSelected
                      ? 'bg-primary-600 font-semibold text-white'
                      : isToday
                        ? 'border border-primary-400 font-semibold text-primary-700 hover:bg-primary-50'
                        : cell.inCurrentMonth
                          ? 'text-slate-800 hover:bg-slate-100'
                          : 'text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          {/* Footer actions */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
            <button
              type="button"
              onClick={handleClear}
              className="cursor-pointer font-medium text-slate-500 hover:text-red-600"
            >
              Xoá
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="cursor-pointer font-semibold text-primary-600 hover:text-primary-700"
            >
              Hôm nay
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
