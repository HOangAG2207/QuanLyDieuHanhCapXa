import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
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
import {
  buildInactiveHamletIds,
  filterSelectableHamlets,
  formatHamletDisplayName,
} from '../areaLevels'
import { residenceSchema, type ResidenceFormValues } from '../schemas'
import type { Residence, ResidenceType } from '../types'

const PAGE_SIZE = 10
const EXPIRING_SOON_DAYS = 15

const TYPE_META: Record<
  ResidenceType,
  {
    noun: string
    createTitle: string
    editTitle: string
    emptyText: string
    startLabel: string
    endLabel: string
    reasonLabel: string
    reasonPlaceholder: string
    ruleHint: string
  }
> = {
  permanent: {
    noun: 'đăng ký thường trú',
    createTitle: 'Đăng ký thường trú mới',
    editTitle: 'Cập nhật đăng ký thường trú',
    emptyText: 'Chưa có đăng ký thường trú nào.',
    startLabel: 'Ngày đăng ký thường trú *',
    endLabel: 'Ngày kết thúc',
    reasonLabel: 'Ghi chú',
    reasonPlaceholder: 'Nhập ghi chú thêm (nếu có)',
    ruleHint:
      'Thường trú là nơi sinh sống ổn định, lâu dài và không giới hạn thời gian. Mỗi nhân khẩu chỉ có 1 nơi thường trú đang hiệu lực; đăng ký thường trú mới sẽ tự động đóng nơi thường trú cũ.',
  },
  temporary: {
    noun: 'đăng ký tạm trú',
    createTitle: 'Đăng ký tạm trú mới',
    editTitle: 'Cập nhật đăng ký tạm trú',
    emptyText: 'Chưa có đăng ký tạm trú nào.',
    startLabel: 'Ngày bắt đầu tạm trú *',
    endLabel: 'Ngày hết hạn tạm trú *',
    reasonLabel: 'Lý do / Ghi chú',
    reasonPlaceholder: 'Nhập lý do tạm trú hoặc ghi chú thêm',
    ruleHint:
      'Tạm trú áp dụng từ 30 ngày đến tối đa 02 năm; cần làm thủ tục gia hạn trong vòng 15 ngày trước khi hết hạn.',
  },
  temporary_absence: {
    noun: 'khai báo tạm vắng',
    createTitle: 'Khai báo tạm vắng mới',
    editTitle: 'Cập nhật khai báo tạm vắng',
    emptyText: 'Chưa có khai báo tạm vắng nào.',
    startLabel: 'Ngày bắt đầu tạm vắng *',
    endLabel: 'Ngày dự kiến trở về',
    reasonLabel: 'Lý do / Nơi đến tạm vắng',
    reasonPlaceholder: 'Nhập lý do rời khỏi nơi cư trú và địa chỉ nơi đến (nếu có)',
    ruleHint: 'Khai báo khi công dân rời khỏi nơi cư trú trong một khoảng thời gian nhất định.',
  },
}

function formatDateVN(iso?: string) {
  if (!iso) return '—'
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

function diffDaysFromToday(isoDate: string): number | null {
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const now = new Date()
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const targetUTC = Date.UTC(parts[0], parts[1] - 1, parts[2])
  return Math.round((targetUTC - todayUTC) / 86_400_000)
}

function getEffectiveStatus(r: Residence): { label: string; color: BadgeColor } {
  if (r.status === 'cancelled') {
    return { label: 'Đã huỷ', color: 'red' }
  }
  if (r.status === 'expired') {
    return { label: 'Hết hạn', color: 'amber' }
  }
  if (r.residence_type !== 'permanent' && r.end_date) {
    const daysLeft = diffDaysFromToday(r.end_date)
    if (daysLeft !== null) {
      if (daysLeft < 0) {
        return { label: 'Hết hạn', color: 'amber' }
      }
      if (daysLeft <= EXPIRING_SOON_DAYS) {
        return {
          label: daysLeft === 0 ? 'Sắp hết hạn (hôm nay)' : `Sắp hết hạn (còn ${daysLeft} ngày)`,
          color: 'orange',
        }
      }
    }
  }
  return { label: 'Còn hiệu lực', color: 'emerald' }
}

export function ResidenceTab({ fixedType }: { fixedType: ResidenceType }) {
  const canCreate = useAuthStore((s) => s.hasPermission('residences:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residences:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residences:delete'))
  const hasRowActions = canUpdate || canDelete
  const meta = TYPE_META[fixedType]
  const isPermanentTab = fixedType === 'permanent'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Residence | null>(null)

  const { data, isPending, isError } = useResidences({
    search,
    residenceType: fixedType,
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

  const selectableIds = useMemo(() => (data?.data ?? []).map((r) => r.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        meta.noun,
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const form = useForm<ResidenceFormValues>({
    resolver: zodResolver(residenceSchema),
    defaultValues: {
      resident_id: '',
      household_id: '',
      hamlet_id: '',
      residence_type: fixedType,
      address_detail: '',
      start_date: '',
      end_date: '',
      status: 'active',
      reason: '',
    },
  })

  const watchedType = useWatch({ control: form.control, name: 'residence_type' }) ?? fixedType
  const formMeta = TYPE_META[watchedType]
  const isFormPermanent = watchedType === 'permanent'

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
        end_date: editing.residence_type === 'permanent' ? '' : (editing.end_date ?? ''),
        status: editing.status,
        reason: editing.reason ?? '',
      })
    } else {
      form.reset({
        resident_id: '',
        household_id: '',
        hamlet_id: '',
        residence_type: fixedType,
        address_detail: '',
        start_date: new Date().toISOString().slice(0, 10),
        end_date: '',
        status: 'active',
        reason: '',
      })
    }
  }, [modalOpen, editing, fixedType, form])

  const onSubmit = (values: ResidenceFormValues) => {
    const payload: ResidenceFormValues =
      values.residence_type === 'permanent'
        ? {
            ...values,
            end_date: '',
            status: values.status === 'expired' ? 'active' : values.status,
          }
        : values

    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values: payload },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật ${formMeta.noun}.`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật cư trú thất bại'),
        },
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          toast.success(`Đã tạo ${formMeta.noun} thành công.`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Đăng ký cư trú thất bại'),
      })
    }
  }

  const handleDelete = (item: Residence) => {
    if (!window.confirm(`Xoá ${meta.noun} của "${item.resident_name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${meta.noun} của "${item.resident_name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const hamlets = useMemo(() => hamletData?.data ?? [], [hamletData])
  const selectableHamlets = useMemo(
    () => filterSelectableHamlets(hamlets, editing?.hamlet_id),
    [hamlets, editing?.hamlet_id],
  )
  const inactiveHamletIds = useMemo(() => buildInactiveHamletIds(hamlets), [hamlets])
  const residents = residentData?.data ?? []
  const households = householdData?.data ?? []

  const hasActiveFilters = Boolean(search || statusFilter)
  const colSpan = (canDelete ? 1 : 0) + (hasRowActions ? 5 : 4)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-60">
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
              onClear={() => {
                setSearch('')
                setPage(1)
              }}
            />
          </div>
          <div className="w-48">
            <Select
              aria-label="Lọc trạng thái cư trú"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Còn hiệu lực</option>
              {!isPermanentTab ? (
                <>
                  <option value="expiring_soon">Sắp hết hạn (≤ 15 ngày)</option>
                  <option value="expired">Hết hạn</option>
                </>
              ) : null}
              <option value="cancelled">Đã huỷ</option>
            </Select>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setStatusFilter('')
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

        {canCreate ? (
          <Button
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
            className="shrink-0 whitespace-nowrap"
          >
            + Thêm mới
          </Button>
        ) : null}
      </div>

      {canDelete ? (
        <BulkDeleteBar
          count={selection.selectedIds.length}
          deleting={bulkDeleting}
          onClear={selection.clear}
          onDelete={() => void handleBulkDelete()}
        />
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-primary-50/40 text-[13px] font-semibold text-primary-700 uppercase">
              <tr>
                {canDelete ? (
                  <th className="w-11 px-4 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      disabled={selectableIds.length === 0}
                      onChange={selection.toggleAll}
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3">Nhân khẩu</th>
                <th className="px-4 py-3">Địa chỉ cư trú</th>
                <th className="px-4 py-3">{isPermanentTab ? 'Ngày đăng ký' : 'Thời hạn'}</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-red-600">
                    Không tải được danh sách cư trú.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    {meta.emptyText}
                  </td>
                </tr>
              ) : (
                data.data.map((r) => {
                  const effective = getEffectiveStatus(r)
                  return (
                    <tr
                      key={r.id}
                      className={
                        selection.selectedSet.has(r.id)
                          ? 'bg-primary-50/40'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      {canDelete ? (
                        <td className="px-4 py-3 text-center">
                          <RowCheckbox
                            checked={selection.selectedSet.has(r.id)}
                            label={`Chọn ${meta.noun} của ${r.resident_name}`}
                            onChange={() => selection.toggleOne(r.id)}
                          />
                        </td>
                      ) : null}
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{r.resident_name}</p>
                        {r.personal_id ? (
                          <p className="font-mono text-[13px] text-slate-500">{r.personal_id}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {formatHamletDisplayName(
                            r.hamlet_name,
                            !inactiveHamletIds.has(r.hamlet_id),
                          )}
                        </p>
                        <p className="text-[13px] text-slate-500">{r.address_detail}</p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-slate-700">
                        {isPermanentTab ? (
                          <>
                            <p className="font-medium text-slate-800">{formatDateVN(r.start_date)}</p>
                            <p className="text-xs text-slate-400">Không thời hạn</p>
                          </>
                        ) : (
                          <>
                            <p>Từ: {formatDateVN(r.start_date)}</p>
                            {r.end_date ? (
                              <p>Đến: {formatDateVN(r.end_date)}</p>
                            ) : (
                              <p className="text-xs text-slate-400">Chưa xác định ngày về</p>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={effective.color} dot>
                          {effective.label}
                        </Badge>
                      </td>
                      {hasRowActions ? (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canUpdate ? (
                              <ActionIconButton
                                icon="edit"
                                label={`Sửa ${meta.noun}`}
                                onClick={() => {
                                  setEditing(r)
                                  setModalOpen(true)
                                }}
                              />
                            ) : null}
                            {canDelete ? (
                              <ActionIconButton
                                icon="delete"
                                label={`Xoá ${meta.noun}`}
                                onClick={() => handleDelete(r)}
                              />
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  )
                })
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
        title={editing ? formMeta.editTitle : formMeta.createTitle}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-800">
            {formMeta.ruleHint}
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Đối tượng &amp; Địa điểm cư trú
            </p>
            <Select
              label="Nhân khẩu *"
              disabled={Boolean(editing)}
              error={form.formState.errors.resident_id?.message}
              {...form.register('resident_id')}
            >
              <option value="">-- Chọn nhân khẩu --</option>
              {(editing ? residents : residents.filter((r) => r.status !== 'deceased')).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Hình thức cư trú *"
                disabled={!editing}
                {...form.register('residence_type')}
              >
                <option value="permanent">Thường trú</option>
                <option value="temporary">Tạm trú</option>
                <option value="temporary_absence">Tạm vắng</option>
              </Select>
              <Select
                label="Đơn vị hành chính *"
                error={form.formState.errors.hamlet_id?.message}
                {...form.register('hamlet_id')}
              >
                <option value="">-- Chọn đơn vị hành chính --</option>
                {selectableHamlets.map((h) => (
                  <option key={h.id} value={h.id}>
                    {formatHamletDisplayName(h.name, h.is_active)}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Địa chỉ cư trú *"
              placeholder="Số nhà, đường, ấp/thôn..."
              error={form.formState.errors.address_detail?.message}
              {...form.register('address_detail')}
            />
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              {isFormPermanent ? 'Thời gian & Chi tiết đăng ký' : 'Thời hạn & Chi tiết đăng ký'}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Hộ gia đình (nếu có)" {...form.register('household_id')}>
                <option value="">-- Không gắn hộ --</option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.household_code} (
                    {formatHamletDisplayName(h.hamlet_name, !inactiveHamletIds.has(h.hamlet_id))})
                  </option>
                ))}
              </Select>
              <Select label="Trạng thái" {...form.register('status')}>
                <option value="active">Còn hiệu lực</option>
                {!isFormPermanent ? <option value="expired">Hết hạn</option> : null}
                <option value="cancelled">Đã huỷ</option>
              </Select>
            </div>

            <div className={`grid grid-cols-1 gap-4 ${isFormPermanent ? '' : 'sm:grid-cols-2'}`}>
              <Controller
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <DatePicker
                    label={formMeta.startLabel}
                    value={field.value}
                    onChange={field.onChange}
                    error={form.formState.errors.start_date?.message}
                  />
                )}
              />
              {!isFormPermanent ? (
                <Controller
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <DatePicker
                      label={formMeta.endLabel}
                      value={field.value}
                      onChange={field.onChange}
                      error={form.formState.errors.end_date?.message}
                    />
                  )}
                />
              ) : null}
            </div>

            <Textarea
              label={formMeta.reasonLabel}
              rows={2}
              placeholder={formMeta.reasonPlaceholder}
              {...form.register('reason')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Lưu đăng ký'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
