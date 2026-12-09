import {
  Children,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
  searchPlaceholder?: string
  emptyText?: string
}

type OptionItem = {
  value: string
  label: string
  disabled?: boolean
}

function renderLabelText(label: string) {
  if (label.endsWith(' *')) {
    return (
      <>
        {label.slice(0, -2)} <span className="text-red-500">*</span>
      </>
    )
  }
  return label
}

function normalizeVN(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ''
}

function extractOptions(children: ReactNode): OptionItem[] {
  const result: OptionItem[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) {
      return
    }
    if (child.type === 'option') {
      const label = extractText(child.props.children)
      const val = child.props.value !== undefined ? String(child.props.value) : label
      result.push({
        value: val,
        label,
        disabled: Boolean(child.props.disabled),
      })
    } else if (child.props.children) {
      result.push(...extractOptions(child.props.children))
    }
  })
  return result
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    error,
    id,
    className = '',
    children,
    value,
    defaultValue,
    disabled,
    onChange,
    onBlur,
    searchPlaceholder = 'Tìm kiếm...',
    emptyText = 'Không tìm thấy kết quả phù hợp',
    ...props
  },
  forwardedRef,
) {
  const autoId = useId()
  const selectId = id ?? props.name ?? autoId

  const selectRef = useRef<HTMLSelectElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const options = useMemo(() => extractOptions(children), [children])
  const isControlled = value !== undefined

  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => {
    if (defaultValue !== undefined) return String(defaultValue)
    return options[0]?.value ?? ''
  })
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number
    left: number
    width: number
  }>({ top: 0, left: 0, width: 220 })

  const currentValue = isControlled ? String(value) : uncontrolledValue

  // Combine forwarded ref (e.g. React Hook Form register) with internal selectRef
  const setRefs = useCallback(
    (el: HTMLSelectElement | null) => {
      selectRef.current = el
      if (typeof forwardedRef === 'function') {
        forwardedRef(el)
      } else if (forwardedRef) {
        forwardedRef.current = el
      }
    },
    [forwardedRef],
  )

  // Intercept direct DOM `.value = ...` writes (e.g. from React Hook Form reset/setValue)
  useEffect(() => {
    const el = selectRef.current
    if (!el || isControlled) return

    const protoDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    if (!protoDesc?.get || !protoDesc?.set) return

    const nativeGet = protoDesc.get
    const nativeSet = protoDesc.set

    // Initial sync with actual DOM value
    const initialDomVal = String(nativeGet.call(el) ?? '')
    setUncontrolledValue(initialDomVal)

    Object.defineProperty(el, 'value', {
      configurable: true,
      get() {
        return nativeGet.call(this)
      },
      set(nextVal: string) {
        nativeSet.call(this, nextVal)
        setUncontrolledValue(String(nextVal ?? ''))
      },
    })

    return () => {
      delete (el as unknown as { value?: unknown }).value
    }
  }, [isControlled])

  // Keep uncontrolled display synced when options load asynchronously (e.g. catalogs/hamlets)
  useEffect(() => {
    if (isControlled || !selectRef.current) return
    const domVal = selectRef.current.value
    if (domVal !== uncontrolledValue) {
      setUncontrolledValue(domVal)
    }
  }, [options, isControlled, uncontrolledValue])

  const filteredOptions = useMemo(() => {
    const normQuery = normalizeVN(query)
    if (!normQuery) return options
    return options.filter((opt) => normalizeVN(opt.label).includes(normQuery))
  }, [options, query])

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue) ?? options[0],
    [options, currentValue],
  )

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const popoverHeight = 280
    const width = Math.max(rect.width, 210)
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < popoverHeight && rect.top > popoverHeight
    const top = openUp
      ? Math.max(8, rect.top - popoverHeight - 6)
      : Math.min(window.innerHeight - popoverHeight - 8, rect.bottom + 6)
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    setPopoverStyle({ top, left, width })
  }, [])

  const openDropdown = () => {
    if (disabled) return
    updatePopoverPosition()
    setQuery('')
    const idx = options.findIndex((o) => o.value === currentValue)
    setActiveIndex(idx >= 0 ? idx : 0)
    setOpen(true)
  }

  // Focus search input when opening
  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  // Close on outside click, Escape, or window resize/scroll
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onScrollOrResize = (e: Event) => {
      if (popoverRef.current?.contains(e.target as Node)) return
      updatePopoverPosition()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [open, updatePopoverPosition])

  const commitValue = (nextVal: string) => {
    const el = selectRef.current
    if (el) {
      const protoDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
      if (protoDesc?.set) {
        protoDesc.set.call(el, nextVal)
      } else {
        el.value = nextVal
      }
      if (!isControlled) {
        setUncontrolledValue(nextVal)
      }
      // Dispatch native change event so React Hook Form and controlled listeners both receive it
      const evt = new Event('change', { bubbles: true })
      el.dispatchEvent(evt)
    } else if (!isControlled) {
      setUncontrolledValue(nextVal)
    }
    setOpen(false)
    triggerRef.current?.focus()
  }

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length,
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length,
      )
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const opt = filteredOptions[activeIndex]
      if (opt && !opt.disabled) {
        commitValue(opt.value)
      }
    }
  }

  const isPlaceholder = selectedOption?.value === ''

  return (
    <div className={label ? 'space-y-1.5' : ''}>
      {label ? (
        <label htmlFor={selectId} className="block text-[13px] font-semibold text-slate-700">
          {renderLabelText(label)}
        </label>
      ) : null}

      {/* Hidden native select preserves React Hook Form register/reset/validation seamlessly */}
      <select
        ref={setRefs}
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        value={isControlled ? value : undefined}
        defaultValue={!isControlled ? defaultValue : undefined}
        onChange={(e) => {
          if (!isControlled) {
            setUncontrolledValue(e.target.value)
          }
          onChange?.(e)
        }}
        onBlur={onBlur}
        className="sr-only"
        {...props}
      >
        {children}
      </select>

      {/* Visible searchable trigger */}
      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props['aria-label']}
        onClick={() => (open ? setOpen(false) : openDropdown())}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm shadow-xs transition-colors focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 ${
          error
            ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:bg-white focus:ring-red-200'
            : 'border-slate-300 bg-white hover:border-primary-400 focus:border-primary-500 focus:ring-primary-100'
        } ${className}`}
      >
        <span className={`truncate ${isPlaceholder ? 'text-slate-500' : 'text-slate-900'}`}>
          {selectedOption?.label ?? '—'}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180 text-primary-600' : ''}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {error ? <p className="text-xs text-red-600">{error}</p> : null}

      {open ? (
        <div
          ref={popoverRef}
          style={{
            top: popoverStyle.top,
            left: popoverStyle.left,
            width: popoverStyle.width,
          }}
          className="fixed z-[75] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5"
        >
          {/* Search box */}
          <div className="border-b border-slate-100 bg-slate-50/70 p-2">
            <div className="relative">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setActiveIndex(0)
                    searchInputRef.current?.focus()
                  }}
                  aria-label="Xoá từ khoá tìm kiếm"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-3.5"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              ) : null}
            </div>
          </div>

          {/* Options list */}
          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-slate-400">{emptyText}</li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const selected = opt.value === currentValue
                const highlighted = idx === activeIndex
                return (
                  <li key={`${opt.value}-${idx}`} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        if (!opt.disabled) commitValue(opt.value)
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        selected
                          ? 'bg-primary-50 font-semibold text-primary-700'
                          : highlighted
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4 shrink-0 text-primary-600"
                          aria-hidden="true"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      ) : null}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
})
