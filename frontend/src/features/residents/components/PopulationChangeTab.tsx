import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreatePopulationChange,
  useHouseholds,
  usePopulationChanges,
  useResidents,
} from '../api'
import { populationChangeSchema, type PopulationChangeFormValues } from '../schemas'
import type { ChangeType } from '../types'

const PAGE_SIZE = 10

const changeLabels: Record<ChangeType, string> = {
  birth: 'Khai sinh / Nhập mới',
  death: 'Khai tử',
  move_in: 'Chuyển đến',
  move_out: 'Chuyển đi',
  split_household: 'Tách hộ',
  merge_household: 'Nhập hộ',
}

function formatDateVN(iso: string) {
  const parts = iso.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso
}

const changeColors: Record<ChangeType, BadgeColor> = {
  birth: 'emerald',
  move_in: 'sky',
  move_out: 'amber',
  split_household: 'indigo',
  merge_household: 'purple',
  death: 'slate',
}

export function PopulationChangeTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('population_changes:create'))
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)

  const { data, isPending, isError } = usePopulationChanges({
    search,
    changeType: typeFilter || undefined,
    page,
    pageSize,
  })
  const { data: residentData } = useResidents({ page: 1, pageSize: 100 })
  const { data: householdData } = useHouseholds({ page: 1, pageSize: 100 })
  const createMutation = useCreatePopulationChange()

  const form = useForm<PopulationChangeFormValues>({
    resolver: zodResolver(populationChangeSchema),
    defaultValues: {
      resident_id: '',
      household_id: '',
      change_type: 'move_in',
      effective_date: '',
      reference_no: '',
      note: '',
    },
  })

  const onSubmit = (values: PopulationChangeFormValues) => {
    createMutation.mutate(values, {
      onSuccess: () => {
        toast.success('Đã ghi nhận biến động nhân khẩu thành công.')
        setModalOpen(false)
        form.reset({
          resident_id: '',
          household_id: '',
          change_type: 'move_in',
          effective_date: new Date().toISOString().slice(0, 10),
          reference_no: '',
          note: '',
        })
      },
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : 'Ghi nhận biến động thất bại'),
    })
  }

  const residents = residentData?.data ?? []
  const households = householdData?.data ?? []

  const hasActiveFilters = Boolean(search || typeFilter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-56">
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
          <div className="w-44">
            <Select
              aria-label="Lọc loại biến động"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả loại biến động</option>
              {Object.entries(changeLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setTypeFilter('')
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
          <Button onClick={() => setModalOpen(true)} className="shrink-0 whitespace-nowrap">
            + Thêm mới
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="w-12 px-4 py-3 text-center">STT</th>
                <th className="px-4 py-3">Ngày hiệu lực</th>
                <th className="px-4 py-3">Nhân khẩu</th>
                <th className="px-4 py-3">Loại biến động</th>
                <th className="px-4 py-3">Hộ / Số giấy tờ</th>
                <th className="px-4 py-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-red-600">
                    Không tải được lịch sử biến động.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có biến động nhân khẩu nào.
                  </td>
                </tr>
              ) : (
                data.data.map((ch, idx) => (
                  <tr key={ch.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center text-[13px] font-medium text-slate-500">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {formatDateVN(ch.effective_date)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{ch.resident_name}</p>
                      {ch.personal_id ? (
                        <p className="font-mono text-[13px] text-slate-500">{ch.personal_id}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={changeColors[ch.change_type]} dot>
                        {changeLabels[ch.change_type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-700">
                      {ch.household_code ? <p>Hộ: {ch.household_code}</p> : null}
                      {ch.reference_no ? <p>Số: {ch.reference_no}</p> : null}
                      {!ch.household_code && !ch.reference_no ? '—' : null}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{ch.note ?? '—'}</td>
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
        title="Ghi nhận biến động nhân khẩu"
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Select
            label="Nhân khẩu *"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Loại biến động *" {...form.register('change_type')}>
              {Object.entries(changeLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
            <Controller
              control={form.control}
              name="effective_date"
              render={({ field }) => (
                <DatePicker
                  label="Ngày hiệu lực *"
                  value={field.value}
                  onChange={field.onChange}
                  error={form.formState.errors.effective_date?.message}
                />
              )}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Hộ gia đình liên quan" {...form.register('household_id')}>
              <option value="">-- Không chọn --</option>
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.household_code} ({h.hamlet_name})
                </option>
              ))}
            </Select>
            <Input
              label="Số giấy tờ / Quyết định"
              placeholder="VD: 123/QĐ-UBND"
              {...form.register('reference_no')}
            />
          </div>

          <Textarea
            label="Ghi chú"
            rows={2}
            placeholder="Thông tin bổ sung (nếu có)"
            {...form.register('note')}
          />

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Lưu biến động
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
