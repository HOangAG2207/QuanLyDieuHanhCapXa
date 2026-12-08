import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <p className="text-5xl font-bold text-primary-600">404</p>
      <p className="text-slate-600">Không tìm thấy trang yêu cầu.</p>
      <Link to="/" className="text-primary-600 hover:underline">
        Về trang chủ
      </Link>
    </div>
  )
}
