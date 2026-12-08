import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreateResidence,
  useDeleteResidence,
  useHamlets,
  useHouseholds,
  useResidences,
  useResidents,
  useUpdateResidence,
} from '../api'
import { residenceSchema, type ResidenceFormValues } from '../schemas'
import type { Residence, ResidenceStatus, ResidenceType } from '../types'

const PAGE_SIZE = 10

const typeLabels: Record<ResidenceType, string> = {
  permanent: 'Thường trú',
  temporary: 'Tạm trú',
  temporary_absence: 'Tạm vắng',
}

const statusLabels: Record<ResidenceStatus, string> = {
  active: 'Còn hiệu lực',
  expired: 'Hết hạn',
  cancelled: 'Đã huỷ',
}

function formatDateVN(iso?: string) {
  if (!iso) return '—'
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

const typeColors: Record<ResidenceType, BadgeColor> = {
  permanent: 'indigo',
  temporary: 'sky',
  temporary_absence: 'purple',
}

const statusColors: Record<ResidenceStatus, BadgeColor> = {
  active: 'emerald',
  expired: 'amber',
  cancelled: 'red',
}

export function ResidenceTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('residences:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residences:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residences:delete'))
  const hasRowActions = canUpdate || canDelete
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Residence | null>(null)

  const { data, isPending, isError } = useResidences({
    search,
    residenceType: typeFilter || undefined,
    status: statusFilter || undefined,
    page,
    pageSize,
  })
  const { data: hamletData } = useHamlets({ page: 1, pageSize: 100 })
  const { data: residentData } = useResidents({ page: 1, pageSize: 100 })
  const { data: householdData } = useHouseholds({ page: 1, pageSize: 100 })

  const createMutation = useCreateResidence()
  const updateMutation = useUpdateResidence()
  const deleteMutation = useDeleteResidence()

  const form = useForm<ResidenceFormValues>({
    resolver: zodResolver(residenceSchema),
    defaultValues: {
      resident_id: '',
      household_id: '',
      hamlet_id: '',
      residence_type: 'permanent',
      address_detail: '',
      start_date: '',
      end_date: '',
      status: 'active',
      reason: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.reset({
        resident_id: editing.resident_id,
        household_id: editing.household_id ?? '',
        hamlet_id: editing.hamlet_id,
        residence_type: editing.residence_type,
        address_detail: editing.address_detail,
        start_date: editing.start_date,
        end_date: editing.end_date ?? '',
        status: editing.status,
        reason: editing.reason ?? '',
      })
    } else {
      form.reset({
        resident_id: '',
        household_id: '',
        hamlet_id: '',
        residence_type: 'permanent',
        address_detail: '',
        start_date: new Date().toISOString().slice(0, 10),
        end_date: '',
        status: 'active',
        reason: '',
      })
    }
  }, [modalOpen, editing, form])

  const onSubmit = (values: ResidenceFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success('Đã cập nhật thông tin cư trú.')
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật cư trú thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success('Đã đăng ký cư trú thành công.')
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Đăng ký cư trú thất bại'),
      })
    }
  }

  const handleDelete = (item: Residence) => {
    if (!window.confirm(`Xoá thông tin cư trú của "${item.resident_name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá đăng ký cư trú của "${item.resident_name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const hamlets = hamletData?.data ?? []
  const residents = residentData?.data ?? []
  const households = householdData?.data ?? []

  const hasActiveFilters = Boolean(search || typeFilter || statusFilter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Tìm họ tên, CCCD, địa chỉ..."
              value={search}
              leftIcon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              }
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            aria-label="Lọc loại cư trú"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
          >
            <option value="">Tất cả hình thức</option>
            <option value="permanent">Thường trú</option>
            <option value="temporary">Tạm trú</option>
            <option value="temporary_absence">Tạm vắng</option>
          </select>
          <select
            aria-label="Lọc trạng thái cư trú"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Còn hiệu lực</option>
            <option value="expired">Hết hạn</option>
            <option value="cancelled">Đã huỷ</option>
          </select>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setTypeFilter('')
                setStatusFilter('')
                setPage(1)
              }}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              Xoá lọc
            </button>
          ) : null}
        </div>

        {canCreate ? (
          <Button
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
          >
            + Đăng ký cư trú
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="w-12 px-4 py-3 text-center">STT</th>
                <th className="px-4 py-3">Nhân khẩu</th>
                <th className="px-4 py-3">Hình thức</th>
                <th className="px-4 py-3">Địa chỉ cư trú</th>
                <th className="px-4 py-3">Thời hạn</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 7 : 6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 7 : 6}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách cư trú.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 7 : 6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có đăng ký cư trú nào.
                  </td>
                </tr>
              ) : (
                data.data.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center text-[13px] font-medium text-slate-500">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.resident_name}</p>
                      {r.personal_id ? (
                        <p className="font-mono text-[13px] text-slate-500">{r.personal_id}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={typeColors[r.residence_type]}>
                        {typeLabels[r.residence_type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{r.hamlet_name}</p>
                      <p className="text-[13px] text-slate-500">{r.address_detail}</p>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-700">
                      <p>Từ: {formatDateVN(r.start_date)}</p>
                      {r.end_date ? <p>Đến: {formatDateVN(r.end_date)}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={statusColors[r.status]} dot>
                        {statusLabels[r.status]}
                      </Badge>
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa đăng ký cư trú"
                              onClick={() => {
                                setEditing(r)
                                setModalOpen(true)
                              }}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label="Xoá đăng ký cư trú"
                              onClick={() => handleDelete(r)}
                            />
                          ) : null}
                        </div>
                      </td>
                    ) : null}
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

      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật đăng ký cư trú' : 'Đăng ký cư trú mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          <div className="space-y-1">
            <label htmlFor="res-person" className="block text-sm font-medium text-slate-700">
              Nhân khẩu *
            </label>
            <select
              id="res-person"
              disabled={Boolean(editing)}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              {...form.register('resident_id')}
            >
              <option value="">-- Chọn nhân khẩu --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                </option>
              ))}
            </select>
            {form.formState.errors.resident_id ? (
              <p className="text-xs text-red-600">{form.formState.errors.resident_id.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="res-type" className="block text-sm font-medium text-slate-700">
                Hình thức cư trú *
              </label>
              <select
                id="res-type"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...form.register('residence_type')}
              >
                <option value="permanent">Thường trú</option>
                <option value="temporary">Tạm trú</option>
                <option value="temporary_absence">Tạm vắng</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="res-hamlet" className="block text-sm font-medium text-slate-700">
                Thôn / Tổ dân phố *
              </label>
              <select
                id="res-hamlet"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...form.register('hamlet_id')}
              >
                <option value="">-- Chọn thôn --</option>
                {hamlets.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              {form.formState.errors.hamlet_id ? (
                <p className="text-xs text-red-600">{form.formState.errors.hamlet_id.message}</p>
              ) : null}
            </div>
          </div>

          <Input
            label="Địa chỉ cư trú *"
            error={form.formState.errors.address_detail?.message}
            {...form.register('address_detail')}
          />

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="res-hh" className="block text-sm font-medium text-slate-700">
                Hộ gia đình (nếu có)
              </label>
              <select
                id="res-hh"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...form.register('household_id')}
              >
                <option value="">-- Không gắn hộ --</option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.household_code} ({h.hamlet_name})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="res-st" className="block text-sm font-medium text-slate-700">
                Trạng thái
              </label>
              <select
                id="res-st"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...form.register('status')}
              >
                <option value="active">Còn hiệu lực</option>
                <option value="expired">Hết hạn</option>
                <option value="cancelled">Đã huỷ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <DatePicker
                  label="Ngày bắt đầu *"
                  value={field.value}
                  onChange={field.onChange}
                  error={form.formState.errors.start_date?.message}
                />
              )}
            />
            <Controller
              control={form.control}
              name="end_date"
              render={({ field }) => (
                <DatePicker
                  label="Ngày kết thúc / hết hạn"
                  value={field.value}
                  onChange={field.onChange}
                  error={form.formState.errors.end_date?.message}
                />
              )}
            />
          </div>

          <Input label="Lý do / Ghi chú" {...form.register('reason')} />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Đăng ký'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
