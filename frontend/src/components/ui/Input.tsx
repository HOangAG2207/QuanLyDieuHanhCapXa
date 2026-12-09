import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  leftIcon?: ReactNode
  hidePasswordToggle?: boolean
  onClear?: () => void
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    id,
    type,
    leftIcon,
    hidePasswordToggle = false,
    onClear,
    className = '',
    ...props
  },
  ref,
) {
  const [showPassword, setShowPassword] = useState(false)
  const inputId = id ?? props.name
  const isPasswordField = type === 'password' && !hidePasswordToggle
  const resolvedType = isPasswordField ? (showPassword ? 'text' : 'password') : type
  const showClearButton =
    Boolean(onClear) && !isPasswordField && !props.disabled && Boolean(props.value)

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
      <div className="relative">
        {leftIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400"
          >
            {leftIcon}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          className={`block w-full rounded-lg border py-2 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 ${
            leftIcon ? 'pl-9' : 'px-3'
          } ${isPasswordField || showClearButton ? 'pr-9' : 'pr-3'} ${
            error
              ? 'border-red-400 bg-red-50/40 focus:border-red-500 focus:bg-white focus:ring-red-200'
              : 'border-slate-300 bg-white hover:border-primary-400 focus:border-primary-500 focus:ring-primary-100'
          } ${className}`}
          {...props}
        />
        {showClearButton ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Đặt lại nội dung tìm kiếm"
            title="Đặt lại nội dung tìm kiếm"
            className="absolute inset-y-0 right-0 flex cursor-pointer items-center rounded-r-lg px-2.5 text-slate-400 transition-colors hover:text-slate-700 focus-visible:text-primary-600 focus-visible:outline-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        ) : null}
        {isPasswordField ? (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            aria-pressed={showPassword}
            title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-2.5 text-slate-400 transition-colors hover:text-slate-600 focus-visible:text-primary-600 focus-visible:outline-none"
          >
            {showPassword ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4.5"
              >
                <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
                <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
                <path d="m2 2 20 20" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4.5"
              >
                <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        ) : null}
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  )
})
