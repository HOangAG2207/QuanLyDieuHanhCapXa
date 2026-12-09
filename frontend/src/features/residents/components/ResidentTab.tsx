import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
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
  useCreateResident,
  useDeleteResident,
  useEthnicities,
  useHamlets,
  useReligions,
  useResidents,
  useUpdateResident,
} from '../api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../areaLevels'
import { residentSchema, type ResidentFormValues } from '../schemas'
import type { Gender, Resident } from '../types'

const PAGE_SIZE = 10

const genderLabels: Record<Gender, string> = {
  male: 'Nam',
  female: 'Nữ',
}

function formatDateVN(isoDate: string) {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export function ResidentTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('residents:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residents:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('residents:delete'))
  const hasRowActions = canUpdate || canDelete
  const [search, setSearch] = useState('')
  const [hamletFilter, setHamletFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [vitalEventFilter, setVitalEventFilter] = useState('')
  const [minAgeFilter, setMinAgeFilter] = useState('')
  const [maxAgeFilter, setMaxAgeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [draftHamlet, setDraftHamlet] = useState('')
  const [draftGender, setDraftGender] = useState('')
  const [draftVitalEvent, setDraftVitalEvent] = useState('')
  const [draftMinAge, setDraftMinAge] = useState('')
  const [draftMaxAge, setDraftMaxAge] = useState('')
  const [ageFilterError, setAgeFilterError] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Resident | null>(null)
  const [viewing, setViewing] = useState<Resident | null>(null)

  const parsedMinAge = minAgeFilter.trim() !== '' ? Number(minAgeFilter) : undefined
  const parsedMaxAge = maxAgeFilter.trim() !== '' ? Number(maxAgeFilter) : undefined

  const { data, isPending, isError } = useResidents({
    search,
    hamletId: hamletFilter || undefined,
    gender: genderFilter || undefined,
    vitalEvent: vitalEventFilter || undefined,
    minAge: parsedMinAge !== undefined && !Number.isNaN(parsedMinAge) ? parsedMinAge : undefined,
    maxAge: parsedMaxAge !== undefined && !Number.isNaN(parsedMaxAge) ? parsedMaxAge : undefined,
    page,
    pageSize,
  })
  const { data: hamletsData } = useHamlets({ page: 1, pageSize: 200 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamletsData?.data ?? []), [hamletsData])
  const { data: ethnicities = [] } = useEthnicities()
  const { data: religions = [] } = useReligions()

  const createMutation = useCreateResident()
  const updateMutation = useUpdateResident()
  const deleteMutation = useDeleteResident()

  const selectableIds = useMemo(() => (data?.data ?? []).map((r) => r.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'nhân khẩu',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResidentFormValues>({
    resolver: zodResolver(residentSchema),
    defaultValues: {
      hamlet_id: '',
      personal_id: '',
      full_name: '',
      date_of_birth: '',
      gender: 'male',
      ethnicity_id: '',
      religion_id: '',
      hometown: '',
      phone: '',
      occupation: '',
      note: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        hamlet_id: editing.hamlet_id ?? '',
        personal_id: editing.personal_id ?? '',
        full_name: editing.full_name,
        date_of_birth: editing.date_of_birth,
        gender: editing.gender,
        ethnicity_id: editing.ethnicity_id ?? '',
        religion_id: editing.religion_id ?? '',
        hometown: editing.hometown ?? '',
        phone: editing.phone ?? '',
        occupation: editing.occupation ?? '',
        note: editing.note ?? '',
      })
    } else {
      reset({
        hamlet_id: '',
        personal_id: '',
        full_name: '',
        date_of_birth: '',
        gender: 'male',
        ethnicity_id: '',
        religion_id: '',
        hometown: '',
        phone: '',
        occupation: '',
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

  const activeFilterCount =
    (hamletFilter ? 1 : 0) +
    (genderFilter ? 1 : 0) +
    (vitalEventFilter ? 1 : 0) +
    (minAgeFilter || maxAgeFilter ? 1 : 0)

  const hasActiveFilters = Boolean(search) || activeFilterCount > 0

  const openFilterModal = () => {
    setDraftHamlet(hamletFilter)
    setDraftGender(genderFilter)
    setDraftVitalEvent(vitalEventFilter)
    setDraftMinAge(minAgeFilter)
    setDraftMaxAge(maxAgeFilter)
    setAgeFilterError('')
    setFilterModalOpen(true)
  }

  const applyFilterModal = () => {
    const minStr = draftMinAge.trim()
    const maxStr = draftMaxAge.trim()
    const minVal = minStr !== '' ? Number(minStr) : null
    const maxVal = maxStr !== '' ? Number(maxStr) : null

    if (
      (minVal !== null && (!Number.isInteger(minVal) || minVal < 0)) ||
      (maxVal !== null && (!Number.isInteger(maxVal) || maxVal < 0))
    ) {
      setAgeFilterError('Độ tuổi phải là số nguyên không âm.')
      return
    }
    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      setAgeFilterError('Tuổi bắt đầu không được lớn hơn tuổi kết thúc.')
      return
    }

    setAgeFilterError('')
    setHamletFilter(draftHamlet)
    setGenderFilter(draftGender)
    setVitalEventFilter(draftVitalEvent)
    setMinAgeFilter(minStr)
    setMaxAgeFilter(maxStr)
    setPage(1)
    setFilterModalOpen(false)
  }

  const resetAllFilters = () => {
    setSearch('')
    setHamletFilter('')
    setGenderFilter('')
    setVitalEventFilter('')
    setMinAgeFilter('')
    setMaxAgeFilter('')
    setPage(1)
  }

  const selectedHamletName = useMemo(
    () => (hamletsData?.data ?? []).find((h) => h.id === hamletFilter)?.name,
    [hamletsData, hamletFilter],
  )

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <div className="w-full sm:w-72">
              <Input
                placeholder="Tìm họ tên, CCCD, SĐT..."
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

            <button
              type="button"
              onClick={openFilterModal}
              className={`inline-flex h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${
                activeFilterCount > 0
                  ? 'border-primary-500 bg-primary-50/70 text-primary-700 hover:bg-primary-50'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
              }`}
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
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <span>Bộ lọc</span>
              {activeFilterCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAllFilters}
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
            <Button onClick={openCreate} className="shrink-0 whitespace-nowrap">
              + Thêm mới
            </Button>
          ) : null}
        </div>

        {activeFilterCount > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
            <span className="text-xs font-medium text-slate-500">Đang lọc:</span>
            {selectedHamletName ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Đơn vị: {selectedHamletName}
                <button
                  type="button"
                  aria-label="Bỏ lọc đơn vị địa bàn"
                  onClick={() => {
                    setHamletFilter('')
                    setPage(1)
                  }}
                  className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  ×
                </button>
              </span>
            ) : null}
            {genderFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Giới tính: {genderLabels[genderFilter as Resident['gender']]}
                <button
                  type="button"
                  aria-label="Bỏ lọc giới tính"
                  onClick={() => {
                    setGenderFilter('')
                    setPage(1)
                  }}
                  className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  ×
                </button>
              </span>
            ) : null}
            {vitalEventFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Hộ tịch: {vitalEventFilter === 'birth' ? 'Khai sinh' : 'Khai tử'}
                <button
                  type="button"
                  aria-label="Bỏ lọc khai sinh khai tử"
                  onClick={() => {
                    setVitalEventFilter('')
                    setPage(1)
                  }}
                  className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  ×
                </button>
              </span>
            ) : null}
            {minAgeFilter || maxAgeFilter ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Độ tuổi:{' '}
                {minAgeFilter && maxAgeFilter
                  ? `${minAgeFilter} – ${maxAgeFilter} tuổi`
                  : minAgeFilter
                    ? `Từ ${minAgeFilter} tuổi`
                    : `Đến ${maxAgeFilter} tuổi`}
                <button
                  type="button"
                  aria-label="Bỏ lọc độ tuổi"
                  onClick={() => {
                    setMinAgeFilter('')
                    setMaxAgeFilter('')
                    setPage(1)
                  }}
                  className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  ×
                </button>
              </span>
            ) : null}
          </div>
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
                <th className="px-4 py-3">Số định danh / CCCD</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Ngày sinh / Giới tính</th>
                <th className="px-4 py-3">Dân tộc / Tôn giáo</th>
                <th className="px-4 py-3">Đơn vị địa bàn</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-red-600">
                    Không tải được danh sách nhân khẩu.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td colSpan={canDelete ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                    Chưa có nhân khẩu nào.
                  </td>
                </tr>
              ) : (
                data.data.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      selection.selectedSet.has(r.id) ? 'bg-primary-50/40' : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(r.id)}
                          label={`Chọn nhân khẩu ${r.full_name}`}
                          onChange={() => selection.toggleOne(r.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      {r.personal_id ? (
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                          {r.personal_id}
                        </code>
                      ) : (
                        <span className="text-[13px] text-slate-400">Chưa cấp</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.full_name}</p>
                      {r.phone ? (
                        <p className="text-[13px] text-slate-500">{r.phone}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{formatDateVN(r.date_of_birth)}</p>
                      <p className="text-[13px] text-slate-500">{genderLabels[r.gender]}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{r.ethnicity_name ?? '—'}</p>
                      {r.religion_name ? (
                        <p className="text-[13px] text-slate-500">{r.religion_name}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {r.hamlet_name ? (
                        <Badge color="sky">{r.hamlet_name}</Badge>
                      ) : (
                        <span className="text-[13px] text-slate-400">Chưa gán</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <ActionIconButton
                          icon="view"
                          label="Xem hồ sơ nhân khẩu"
                          onClick={() => setViewing(r)}
                        />
                        {hasRowActions ? (
                          <>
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
                          </>
                        ) : null}
                      </div>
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

      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật thông tin nhân khẩu' : 'Thêm nhân khẩu mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Thông tin nhân thân
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Đơn vị địa bàn quản lý *"
                error={errors.hamlet_id?.message}
                {...register('hamlet_id')}
              >
                <option value="">-- Chọn đơn vị địa bàn --</option>
                {hamletTree.map(({ hamlet: h, depth }) => (
                  <option key={h.id} value={h.id}>
                    {formatHamletOptionLabel(h, depth)}
                  </option>
                ))}
              </Select>
              <Input
                label="Số định danh / CCCD (12 số)"
                placeholder="Để trống nếu chưa cấp"
                maxLength={12}
                error={errors.personal_id?.message}
                {...register('personal_id')}
              />
            </div>
            <Input
              label="Họ và tên *"
              placeholder="Nhập họ và tên đầy đủ"
              error={errors.full_name?.message}
              {...register('full_name')}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <div className="space-y-1.5">
                <p className="block text-[13px] font-semibold text-slate-700">
                  Giới tính <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex h-[38px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50/60 has-[:checked]:text-primary-700">
                    <input
                      type="radio"
                      value="male"
                      className="size-4 accent-primary-600"
                      {...register('gender')}
                    />
                    <span>Nam</span>
                  </label>
                  <label className="flex h-[38px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50/60 has-[:checked]:text-primary-700">
                    <input
                      type="radio"
                      value="female"
                      className="size-4 accent-primary-600"
                      {...register('gender')}
                    />
                    <span>Nữ</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Dân tộc" {...register('ethnicity_id')}>
                <option value="">-- Chọn dân tộc --</option>
                {ethnicities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
              <Select label="Tôn giáo" {...register('religion_id')}>
                <option value="">-- Chọn tôn giáo --</option>
                {religions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Liên hệ &amp; Thông tin bổ sung
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Điện thoại" placeholder="Nhập số điện thoại" {...register('phone')} />
              <Input label="Nghề nghiệp" placeholder="Nhập nghề nghiệp" {...register('occupation')} />
            </div>

            <Input label="Quê quán" placeholder="Xã/Phường, Tỉnh/Thành phố" {...register('hometown')} />

            <Textarea
              label="Ghi chú"
              rows={2}
              placeholder="Ghi chú thêm (nếu có)"
              {...register('note')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Thêm nhân khẩu'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resident Detail Modal */}
      <Modal
        open={Boolean(viewing)}
        title={viewing ? `Hồ sơ nhân khẩu: ${viewing.full_name}` : 'Hồ sơ nhân khẩu'}
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-2xl"
      >
        {viewing ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-4 py-3">
              <div>
                <p className="text-base font-bold text-slate-900">{viewing.full_name}</p>
                <p className="mt-0.5 font-mono text-xs text-slate-600">
                  CCCD/Định danh: {viewing.personal_id ?? 'Chưa cấp'}
                </p>
              </div>
              {viewing.hamlet_name ? (
                <Badge color="sky">{viewing.hamlet_name}</Badge>
              ) : null}
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-slate-500">Ngày sinh</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {formatDateVN(viewing.date_of_birth)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Giới tính</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {genderLabels[viewing.gender]}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Dân tộc</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {viewing.ethnicity_name ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Tôn giáo</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {viewing.religion_name ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Số điện thoại</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{viewing.phone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Nghề nghiệp</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{viewing.occupation ?? '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Quê quán</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{viewing.hometown ?? '—'}</dd>
              </div>
              {viewing.note ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Ghi chú</dt>
                  <dd className="mt-0.5 text-slate-700">{viewing.note}</dd>
                </div>
              ) : null}
            </dl>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => setViewing(null)}>
                Đóng
              </Button>
              {canUpdate ? (
                <Button
                  type="button"
                  onClick={() => {
                    const target = viewing
                    setViewing(null)
                    openEdit(target)
                  }}
                >
                  Chỉnh sửa
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
      <Modal
        open={filterModalOpen}
        title="Bộ lọc nhân khẩu"
        onClose={() => setFilterModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <Select
              label="Đơn vị địa bàn"
              value={draftHamlet}
              onChange={(e) => setDraftHamlet(e.target.value)}
            >
              <option value="">Tất cả đơn vị địa bàn</option>
              {hamletTree.map(({ hamlet: h, depth }) => (
                <option key={h.id} value={h.id}>
                  {formatHamletOptionLabel(h, depth)}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Giới tính"
                value={draftGender}
                onChange={(e) => setDraftGender(e.target.value)}
              >
                <option value="">Tất cả giới tính</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </Select>

              <Select
                label="Khai sinh / Khai tử"
                value={draftVitalEvent}
                onChange={(e) => setDraftVitalEvent(e.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="birth">Khai sinh</option>
                <option value="death">Khai tử</option>
              </Select>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">Độ tuổi (năm)</p>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  min={0}
                  max={150}
                  placeholder="Từ tuổi (VD: 18)"
                  value={draftMinAge}
                  onChange={(e) => {
                    setDraftMinAge(e.target.value)
                    setAgeFilterError('')
                  }}
                />
                <Input
                  type="number"
                  min={0}
                  max={150}
                  placeholder="Đến tuổi (VD: 60)"
                  value={draftMaxAge}
                  onChange={(e) => {
                    setDraftMaxAge(e.target.value)
                    setAgeFilterError('')
                  }}
                />
              </div>
              {ageFilterError ? (
                <p className="mt-1 text-xs text-red-600">{ageFilterError}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setDraftHamlet('')
                setDraftGender('')
                setDraftVitalEvent('')
                setDraftMinAge('')
                setDraftMaxAge('')
                setAgeFilterError('')
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500 bg-white px-3 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Xoá bộ lọc
            </button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={() => setFilterModalOpen(false)}>
                Huỷ
              </Button>
              <Button type="button" onClick={applyFilterModal}>
                Áp dụng
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
