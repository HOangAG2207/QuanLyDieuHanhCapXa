import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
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

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, rows = 3, className = '', ...props },
  ref,
) {
  const autoId = useId()
  const textareaId = id ?? props.name ?? autoId

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={textareaId} className="block text-[13px] font-semibold text-slate-700">
          {renderLabelText(label)}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        className={`block w-full rounded-lg border px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 ${
          error
            ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:bg-white focus:ring-red-200'
            : 'border-slate-300 bg-white hover:border-primary-400 focus:border-primary-500 focus:ring-primary-100'
        } ${className}`}
        {...props}
      />
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  )
})
