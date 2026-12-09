import { useNavigate } from 'react-router'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-primary-50/50 to-slate-100 px-4 py-12">
      {/* Subtle decorative background blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-28 size-96 rounded-full bg-primary-200/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 -bottom-28 size-[28rem] rounded-full bg-sky-200/35 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl border border-slate-200/80 bg-white/95 px-8 py-12 text-center shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:px-14 sm:py-16">
        <p className="bg-gradient-to-r from-primary-700 via-primary-600 to-sky-500 bg-clip-text text-[6.5rem] leading-none font-extrabold tracking-tight text-transparent select-none sm:text-[9.5rem]">
          404
        </p>

        <div className="mt-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-1.5 text-sm font-semibold text-amber-700 ring-1 ring-amber-200/80">
            <span className="size-2 rounded-full bg-amber-500" />
            Không tìm thấy trang
          </span>
        </div>

        <h1 className="mt-6 text-2xl font-bold text-slate-900 sm:text-3xl">
          Trang bạn tìm kiếm không tồn tại
        </h1>

        <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-slate-500 sm:text-lg">
          Đường dẫn có thể đã bị thay đổi, xoá bỏ hoặc bạn đã nhập nhầm địa chỉ truy cập.
        </p>

        <div className="mt-9 flex justify-center">
          <button
            type="button"
            onClick={() => void navigate(-1)}
            className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-primary-600 px-7 py-3.5 text-base font-semibold text-white shadow-md shadow-primary-600/20 transition-colors hover:bg-primary-700 focus:ring-2 focus:ring-primary-500/40 focus:outline-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
              aria-hidden="true"
            >
              <path d="m12 19-7-7 7-7" />
              <path d="M19 12H5" />
            </svg>
            Quay lại trang trước
          </button>
        </div>
      </div>

      <p className="relative z-10 mt-6 text-xs text-slate-400">
        Hệ thống Quản lý điều hành &bull; Mã lỗi 404
      </p>
    </div>
  )
}
