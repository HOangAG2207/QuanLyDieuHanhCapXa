import { useHealth } from '../api'

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
        ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      }`}
    >
      <span className={`size-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
      {label}
    </span>
  )
}

export function HomePage() {
  const { data, isPending, isError } = useHealth()

  return (
    <div className="max-w-3xl space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Chào mừng</h2>
        <p className="mt-1 text-slate-600">
          Hệ thống hỗ trợ UBND cấp xã quản lý dân cư, người dùng - phân quyền và tiếp nhận phản
          ánh, kiến nghị của người dân.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="mb-3 text-lg font-semibold">Trạng thái hệ thống</h2>
        {isPending ? (
          <p className="text-slate-500">Đang kiểm tra...</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <StatusBadge ok={!isError} label={isError ? 'API: không kết nối được' : 'API: hoạt động'} />
            <StatusBadge
              ok={data?.database === 'up'}
              label={data?.database === 'up' ? 'Cơ sở dữ liệu: hoạt động' : 'Cơ sở dữ liệu: lỗi'}
            />
          </div>
        )}
      </section>
    </div>
  )
}
