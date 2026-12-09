import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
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
  useCreatePopulationChange,
  useDeletePopulationChange,
  useHouseholds,
  usePopulationChanges,
  useResidents,
  useUpdatePopulationChange,
} from '../api'
import { populationChangeSchema, type PopulationChangeFormValues } from '../schemas'
import type { PopulationChange } from '../types'

export type VitalEventType = 'birth' | 'death'

const PAGE_SIZE = 10

const EVENT_META: Record<
  VitalEventType,
  {
    noun: string
    createTitle: string
    editTitle: string
    dateColumn: string
    dateLabel: string
    refColumn: string
    refLabel: string
    refPlaceholder: string
    emptyText: string
    notePlaceholder: string
  }
> = {
  birth: {
    noun: 'hồ sơ khai sinh',
    createTitle: 'Đăng ký khai sinh mới',
    editTitle: 'Cập nhật hồ sơ khai sinh',
    dateColumn: 'Ngày khai sinh',
    dateLabel: 'Ngày đăng ký khai sinh *',
    refColumn: 'Số giấy khai sinh',
    refLabel: 'Số giấy khai sinh',
    refPlaceholder: 'VD: KS-2026-001',
    emptyText: 'Chưa có hồ sơ khai sinh nào.',
    notePlaceholder: 'Nơi sinh, thông tin cha/mẹ hoặc ghi chú bổ sung...',
  },
  death: {
    noun: 'hồ sơ khai tử',
    createTitle: 'Đăng ký khai tử mới',
    editTitle: 'Cập nhật hồ sơ khai tử',
    dateColumn: 'Ngày khai tử',
    dateLabel: 'Ngày đăng ký khai tử *',
    refColumn: 'Số giấy khai tử',
    refLabel: 'Số giấy khai tử',
    refPlaceholder: 'VD: KT-2026-001',
    emptyText: 'Chưa có hồ sơ khai tử nào.',
    notePlaceholder: 'Nguyên nhân, nơi mất hoặc ghi chú bổ sung...',
  },
}

function formatDateVN(iso: string) {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

export function VitalEventTab({ eventType }: { eventType: VitalEventType }) {
  const canCreate = useAuthStore((s) => s.hasPermission('population_changes:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('population_changes:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('population_changes:delete'))
  const hasRowActions = canUpdate || canDelete
  const meta = EVENT_META[eventType]

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PopulationChange | null>(null)

  const { data, isPending, isError } = usePopulationChanges({
    search,
    changeType: eventType,
    page,
    pageSize,
  })
  const { data: residentData } = useResidents({ page: 1, pageSize: 200 })
  const { data: householdData } = useHouseholds({ page: 1, pageSize: 200 })

  const createMutation = useCreatePopulationChange()
  const updateMutation = useUpdatePopulationChange()
  const deleteMutation = useDeletePopulationChange()

  const selectableIds = useMemo(() => (data?.data ?? []).map((item) => item.id), [data])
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

  const form = useForm<PopulationChangeFormValues>({
    resolver: zodResolver(populationChangeSchema),
    defaultValues: {
      resident_id: '',
      household_id: '',
      change_type: eventType,
      effective_date: '',
      reference_no: '',
      note: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.reset({
        resident_id: editing.resident_id,
        household_id: editing.household_id ?? '',
        change_type: eventType,
        effective_date: editing.effective_date,
        reference_no: editing.reference_no ?? '',
        note: editing.note ?? '',
      })
    } else {
      form.reset({
        resident_id: '',
        household_id: '',
        change_type: eventType,
        effective_date: new Date().toISOString().slice(0, 10),
        reference_no: '',
        note: '',
      })
    }
  }, [modalOpen, editing, eventType, form])

  const onSubmit = (values: PopulationChangeFormValues) => {
    const payload: PopulationChangeFormValues = { ...values, change_type: eventType }
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values: payload },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật ${meta.noun}.`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : `Cập nhật ${meta.noun} thất bại`),
        },
      )
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          toast.success(`Đã thêm ${meta.noun} thành công.`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : `Thêm ${meta.noun} thất bại`),
      })
    }
  }

  const handleDelete = (item: PopulationChange) => {
    if (!window.confirm(`Xoá ${meta.noun} của "${item.resident_name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${meta.noun} của "${item.resident_name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const residents = residentData?.data ?? []
  const households = householdData?.data ?? []
  const colSpan = (canDelete ? 1 : 0) + (hasRowActions ? 6 : 5)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Input
              placeholder="Tìm họ tên, CCCD, số giấy tờ..."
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
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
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
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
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
                <th className="px-4 py-3">{meta.refColumn}</th>
                <th className="px-4 py-3">Hộ gia đình</th>
                <th className="px-4 py-3">{meta.dateColumn}</th>
                <th className="px-4 py-3">Ghi chú</th>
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
                    Không tải được danh sách {meta.noun}.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                    {meta.emptyText}
                  </td>
                </tr>
              ) : (
                data.data.map((item) => (
                  <tr
                    key={item.id}
                    className={
                      selection.selectedSet.has(item.id)
                        ? 'bg-primary-50/40'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(item.id)}
                          label={`Chọn ${meta.noun} của ${item.resident_name}`}
                          onChange={() => selection.toggleOne(item.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.resident_name}</p>
                      {item.personal_id ? (
                        <p className="font-mono text-[13px] text-slate-500">{item.personal_id}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px] font-medium text-slate-700">
                      {item.reference_no ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px] text-slate-700">
                      {item.household_code ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDateVN(item.effective_date)}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-[13px] text-slate-600">
                      {item.note ?? '—'}
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label={`Sửa ${meta.noun}`}
                              onClick={() => {
                                setEditing(item)
                                setModalOpen(true)
                              }}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label={`Xoá ${meta.noun}`}
                              onClick={() => handleDelete(item)}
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
        title={editing ? meta.editTitle : meta.createTitle}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Thông tin đối tượng &amp; Hộ gia đình
            </p>
            <Select
              label="Nhân khẩu *"
              disabled={Boolean(editing)}
              error={form.formState.errors.resident_id?.message}
              {...form.register('resident_id')}
            >
              <option value="">-- Chọn nhân khẩu --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name} {r.personal_id ? `(${r.personal_id})` : ''}
                </option>
              ))}
            </Select>

            <Select label="Hộ gia đình (nếu có)" {...form.register('household_id')}>
              <option value="">-- Không gắn hộ --</option>
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.household_code} ({h.hamlet_name})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Chi tiết giấy tờ hộ tịch
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="effective_date"
                render={({ field }) => (
                  <DatePicker
                    label={meta.dateLabel}
                    value={field.value}
                    onChange={field.onChange}
                    error={form.formState.errors.effective_date?.message}
                  />
                )}
              />
              <Input
                label={meta.refLabel}
                placeholder={meta.refPlaceholder}
                {...form.register('reference_no')}
              />
            </div>

            <Textarea
              label="Ghi chú"
              rows={3}
              placeholder={meta.notePlaceholder}
              {...form.register('note')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Lưu hồ sơ'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
