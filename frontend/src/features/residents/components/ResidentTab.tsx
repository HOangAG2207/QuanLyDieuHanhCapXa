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
  useCreateResident,
  useDeleteResident,
  useEthnicities,
  useReligions,
  useResidents,
  useUpdateResident,
} from '../api'
import { residentSchema, type ResidentFormValues } from '../schemas'
import type { Gender, Resident, ResidentStatus } from '../types'

const PAGE_SIZE = 10

const genderLabels: Record<Gender, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
}

const statusLabels: Record<ResidentStatus, string> = {
  active: 'Đang cư trú',
  moved_out: 'Đã chuyển đi',
  deceased: 'Đã mất',
}

function formatDateVN(isoDate: string) {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

const statusColors: Record<ResidentStatus, BadgeColor> = {
  active: 'emerald',
  moved_out: 'amber',
  deceased: 'slate',
}

export function ResidentTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('residents:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residents:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residents:delete'))
  const hasRowActions = canUpdate || canDelete
  const [search, setSearch] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Resident | null>(null)

  const { data, isPending, isError } = useResidents({
    search,
    gender: genderFilter || undefined,
    status: statusFilter || undefined,
    page,
    pageSize,
  })
  const { data: ethnicities = [] } = useEthnicities()
  const { data: religions = [] } = useReligions()

  const createMutation = useCreateResident()
  const updateMutation = useUpdateResident()
  const deleteMutation = useDeleteResident()

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResidentFormValues>({
    resolver: zodResolver(residentSchema),
    defaultValues: {
      personal_id: '',
      full_name: '',
      date_of_birth: '',
      gender: 'male',
      ethnicity_id: '',
      religion_id: '',
      hometown: '',
      phone: '',
      occupation: '',
      status: 'active',
      note: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        personal_id: editing.personal_id ?? '',
        full_name: editing.full_name,
        date_of_birth: editing.date_of_birth,
        gender: editing.gender,
        ethnicity_id: editing.ethnicity_id ?? '',
        religion_id: editing.religion_id ?? '',
        hometown: editing.hometown ?? '',
        phone: editing.phone ?? '',
        occupation: editing.occupation ?? '',
        status: editing.status,
        note: editing.note ?? '',
      })
    } else {
      reset({
        personal_id: '',
        full_name: '',
        date_of_birth: '',
        gender: 'male',
        ethnicity_id: '',
        religion_id: '',
        hometown: '',
        phone: '',
        occupation: '',
        status: 'active',
        note: '',
      })
    }
  }, [modalOpen, editing, reset])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (r: Resident) => {
    setEditing(r)
    setModalOpen(true)
  }

  const onSubmit = (values: ResidentFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật nhân khẩu "${values.full_name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật nhân khẩu thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm nhân khẩu "${values.full_name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm nhân khẩu thất bại'),
      })
    }
  }

  const handleDelete = (r: Resident) => {
    if (!window.confirm(`Bạn có chắc muốn xoá nhân khẩu "${r.full_name}"?`)) return
    deleteMutation.mutate(r.id, {
      onSuccess: () => toast.success(`Đã xoá nhân khẩu "${r.full_name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72">
            <Input
              placeholder="Tìm họ tên, số CCCD/định danh, SĐT..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            aria-label="Lọc giới tính"
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Tất cả giới tính</option>
            <option value="male">Nam</option>
            <option value="female">Nữ</option>
            <option value="other">Khác</option>
          </select>
          <select
            aria-label="Lọc trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang cư trú</option>
            <option value="moved_out">Đã chuyển đi</option>
            <option value="deceased">Đã mất</option>
          </select>
        </div>

        {canCreate ? <Button onClick={openCreate}>+ Thêm nhân khẩu</Button> : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Số định danh / CCCD</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Ngày sinh / Giới tính</th>
                <th className="px-4 py-3">Dân tộc / Tôn giáo</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 6 : 5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 6 : 5}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách nhân khẩu.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 6 : 5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có nhân khẩu nào.
                  </td>
                </tr>
              ) : (
                data.data.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {r.personal_id ?? <span className="font-sans font-normal text-slate-400">Chưa cấp</span>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{r.full_name}</p>
                      {r.phone ? <p className="text-xs text-slate-500">{r.phone}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{formatDateVN(r.date_of_birth)}</p>
                      <p className="text-xs text-slate-500">{genderLabels[r.gender]}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{r.ethnicity_name ?? '—'}</p>
                      {r.religion_name ? (
                        <p className="text-xs text-slate-500">{r.religion_name}</p>
                      ) : null}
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
                              label="Sửa nhân khẩu"
                              onClick={() => openEdit(r)}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label="Xoá nhân khẩu"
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
        title={editing ? 'Cập nhật thông tin nhân khẩu' : 'Thêm nhân khẩu mới'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Số định danh / CCCD (12 số)"
              placeholder="Để trống nếu chưa cấp"
              maxLength={12}
              error={errors.personal_id?.message}
              {...register('personal_id')}
            />
            <Input
              label="Họ và tên *"
              error={errors.full_name?.message}
              {...register('full_name')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Controller
              control={control}
              name="date_of_birth"
              render={({ field }) => (
                <DatePicker
                  label="Ngày sinh *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.date_of_birth?.message}
                />
              )}
            />
            <div className="space-y-1">
              <label htmlFor="res-gender" className="block text-sm font-medium text-slate-700">
                Giới tính *
              </label>
              <select
                id="res-gender"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...register('gender')}
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="res-status" className="block text-sm font-medium text-slate-700">
                Trạng thái
              </label>
              <select
                id="res-status"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...register('status')}
              >
                <option value="active">Đang cư trú</option>
                <option value="moved_out">Đã chuyển đi</option>
                <option value="deceased">Đã mất</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="res-eth" className="block text-sm font-medium text-slate-700">
                Dân tộc
              </label>
              <select
                id="res-eth"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...register('ethnicity_id')}
              >
                <option value="">-- Chọn dân tộc --</option>
                {ethnicities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="res-rel" className="block text-sm font-medium text-slate-700">
                Tôn giáo
              </label>
              <select
                id="res-rel"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...register('religion_id')}
              >
                <option value="">-- Chọn tôn giáo --</option>
                {religions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input label="Điện thoại" {...register('phone')} />
            <Input label="Nghề nghiệp" {...register('occupation')} />
          </div>

          <Input label="Quê quán" {...register('hometown')} />

          <div className="space-y-1">
            <label htmlFor="res-note" className="block text-sm font-medium text-slate-700">
              Ghi chú
            </label>
            <textarea
              id="res-note"
              rows={2}
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              {...register('note')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Thêm nhân khẩu'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
