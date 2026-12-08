import { forwardRef, useId, type SelectHTMLAttributes } from 'react'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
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

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, id, className = '', children, ...props },
  ref,
) {
  const autoId = useId()
  const selectId = id ?? props.name ?? autoId

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={selectId} className="block text-[13px] font-semibold text-slate-700">
          {renderLabelText(label)}
        </label>
      ) : null}
      <select
        ref={ref}
        id={selectId}
        className={`block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 ${
          error
            ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:bg-white focus:ring-red-200'
            : 'border-slate-300 bg-white hover:border-primary-400 focus:border-primary-500 focus:ring-primary-100'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  )
})
