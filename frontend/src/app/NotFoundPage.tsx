import { Link, useLocation, useNavigate } from 'react-router'

export function NotFoundPage() {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-primary-50/50 to-slate-100 px-4 py-10">
      {/* Subtle decorative background blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-primary-200/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-sky-200/35 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200/80 bg-white/95 p-8 text-center shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-10">
        {/* System brand header */}
        <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-slate-50/80 px-3.5 py-1.5">
          <img
            src="/dxcenter-logo.png"
            alt="Logo Hệ thống"
            className="size-6 rounded-md object-contain"
          />
          <span className="text-xs font-semibold tracking-wide text-slate-700">
            Hệ thống Quản lý điều hành
          </span>
        </div>

        {/* Visual illustration + 404 typography */}
        <div className="relative mx-auto mb-5 flex flex-col items-center">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 ring-8 ring-primary-50/50">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-8"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
              <path d="m13.5 8.5-5 5" />
              <path d="m8.5 8.5 5 5" />
            </svg>
          </div>

          <p className="bg-gradient-to-r from-primary-700 via-primary-600 to-sky-500 bg-clip-text text-7xl font-extrabold tracking-tight text-transparent select-none sm:text-8xl">
            404
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200/70">
          <span className="size-1.5 rounded-full bg-amber-500" />
          Không tìm thấy trang
        </span>

        <h1 className="mt-4 text-xl font-bold text-slate-900 sm:text-2xl">
          Trang bạn tìm kiếm không tồn tại
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Đường dẫn có thể đã bị thay đổi, xoá bỏ hoặc bạn đã nhập nhầm địa chỉ truy cập.
        </p>

        <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
          <span className="shrink-0 font-medium text-slate-400">Đường dẫn:</span>
          <code className="truncate font-mono text-slate-700">{location.pathname}</code>
        </div>

        {/* Action buttons */}
        <div className="mt-7 flex flex-col-reverse items-center justify-center gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => void navigate(-1)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:ring-2 focus:ring-primary-500/30 focus:outline-none sm:w-auto"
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
              <path d="m12 19-7-7 7-7" />
              <path d="M19 12H5" />
            </svg>
            Quay lại trang trước
          </button>

          <Link
            to="/"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary-600/20 transition-colors hover:bg-primary-700 focus:ring-2 focus:ring-primary-500/40 focus:outline-none sm:w-auto"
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
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            Về trang chủ
          </Link>
        </div>
      </div>

      <p className="relative z-10 mt-6 text-xs text-slate-400">
        Hệ thống Quản lý điều hành &bull; Mã lỗi 404
      </p>
    </div>
  )
}
