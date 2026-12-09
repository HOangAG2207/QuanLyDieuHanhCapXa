import { useState } from 'react'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { useAuditLogs } from '../api'

const PAGE_SIZE = 10

const resourceLabels: Record<string, string> = {
  auth: 'Xác thực',
  department: 'Phòng ban',
  user: 'Người dùng',
  hamlet: 'Thôn / Tổ dân phố',
  resident: 'Nhân khẩu',
  household: 'Hộ gia đình',
  residence: 'Cư trú',
  population_change: 'Biến động dân cư',
  system_settings: 'Cấu hình hệ thống',
}

const actionLabels: Record<string, string> = {
  login: 'Đăng nhập',
  logout: 'Đăng xuất',
  create: 'Thêm mới',
  update: 'Cập nhật',
  delete: 'Xoá',
  reset_password: 'Đặt lại mật khẩu',
  change_password: 'Đổi mật khẩu',
  update_profile: 'Cập nhật hồ sơ cá nhân',
  update_branding: 'Cập nhật giao diện đăng nhập',
  upload_login_bg: 'Tải ảnh nền đăng nhập',
  upload_company_logo: 'Tải logo công ty',
  add_member: 'Thêm thành viên hộ',
  remove_member: 'Rời hộ',
}

function formatDateTimeVN(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

const actionColors: Record<string, BadgeColor> = {
  create: 'emerald',
  add_member: 'emerald',
  update: 'blue',
  delete: 'red',
  remove_member: 'red',
  login: 'sky',
  logout: 'slate',
  change_password: 'amber',
  reset_password: 'amber',
}

export function AuditLogsPage() {
  const [resourceType, setResourceType] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const { data, isPending, isError } = useAuditLogs({
    resourceType: resourceType || undefined,
    action: action || undefined,
    page,
    pageSize,
  })

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Nhật ký hệ thống</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Theo dõi lịch sử đăng nhập và các thao tác thay đổi dữ liệu trên hệ thống.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="w-44">
          <Select
            aria-label="Lọc theo đối tượng"
            value={resourceType}
            onChange={(e) => {
              setResourceType(e.target.value)
              setPage(1)
            }}
          >
            <option value="">Tất cả đối tượng</option>
            {Object.entries(resourceLabels).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-44">
          <Select
            aria-label="Lọc theo hành động"
            value={action}
            onChange={(e) => {
              setAction(e.target.value)
              setPage(1)
            }}
          >
            <option value="">Tất cả hành động</option>
            {Object.entries(actionLabels).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        {resourceType || action ? (
          <button
            type="button"
            onClick={() => {
              setResourceType('')
              setAction('')
              setPage(1)
            }}
            className="inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-3.5"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Đặt lại
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase">
              <tr>
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Đối tượng</th>
                <th className="px-4 py-3">Địa chỉ IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Đang tải nhật ký...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-red-600">
                    Không tải được nhật ký hệ thống.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Chưa có bản ghi nhật ký nào.
                  </td>
                </tr>
              ) : (
                data.data.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {formatDateTimeVN(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{log.actor_full_name ?? 'Hệ thống'}</p>
                      {log.actor_username ? (
                        <p className="text-xs text-slate-500">{log.actor_username}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={actionColors[log.action] ?? 'slate'} dot>
                        {actionLabels[log.action] ?? log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {resourceLabels[log.resource_type] ?? log.resource_type}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {log.ip_address ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data ? (
          <Pagination
            page={data.meta.page}
            pageSize={data.meta.page_size}
            total={data.meta.total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
