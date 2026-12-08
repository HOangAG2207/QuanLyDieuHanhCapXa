import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useCreateHamlet, useDeleteHamlet, useHamlets, useUpdateHamlet } from '../api'
import { AREA_LEVELS, getAreaLevelMeta, getUnitTypeLabel } from '../areaLevels'
import { hamletSchema, type HamletFormValues } from '../schemas'
import type { Hamlet } from '../types'

const PAGE_SIZE = 10

export function HamletTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('catalogs:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('catalogs:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('catalogs:delete'))
  const hasRowActions = canUpdate || canDelete

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [parentFilter, setParentFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Hamlet | null>(null)

  const { data, isPending, isError } = useHamlets({
    search,
    level: levelFilter ? Number(levelFilter) : undefined,
    parentId: parentFilter || undefined,
    page,
    pageSize,
  })
  // Load all units in scope to populate parent dropdowns cleanly
  const { data: allUnitsData } = useHamlets({ page: 1, pageSize: 200 })
  const allUnits = allUnitsData?.data ?? []

  const createMutation = useCreateHamlet()
  const updateMutation = useUpdateHamlet()
  const deleteMutation = useDeleteHamlet()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<HamletFormValues>({
    resolver: zodResolver(hamletSchema),
    defaultValues: {
      parent_id: '',
      level: 3,
      unit_type: 'hamlet',
      code: '',
      name: '',
      leader_name: '',
      leader_phone: '',
      sort_order: 0,
      is_active: true,
    },
  })

  const watchedLevel = useWatch({ control, name: 'level' })
  const watchedUnitType = useWatch({ control, name: 'unit_type' })
  const currentLevelMeta = getAreaLevelMeta(watchedLevel || 3)

  const eligibleParents = allUnits.filter(
    (u) => u.level === (watchedLevel || 3) - 1 && u.id !== editing?.id,
  )

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        parent_id: editing.parent_id ?? '',
        level: editing.level || 3,
        unit_type: editing.unit_type || getAreaLevelMeta(editing.level || 3).unitTypes[0].value,
        code: editing.code,
        name: editing.name,
        leader_name: editing.leader_name ?? '',
        leader_phone: editing.leader_phone ?? '',
        sort_order: editing.sort_order,
        is_active: editing.is_active,
      })
    } else {
      reset({
        parent_id: '',
        level: 3,
        unit_type: 'hamlet',
        code: '',
        name: '',
        leader_name: '',
        leader_phone: '',
        sort_order: 0,
        is_active: true,
      })
    }
  }, [modalOpen, editing, reset])

  // Ensure unit_type stays valid when user switches level in the form
  useEffect(() => {
    if (!modalOpen) return
    const allowedTypes = currentLevelMeta.unitTypes.map((t) => t.value)
    if (!allowedTypes.includes(watchedUnitType)) {
      setValue('unit_type', allowedTypes[0])
    }
    if (watchedLevel === 1) {
      setValue('parent_id', '')
    }
  }, [modalOpen, watchedLevel, watchedUnitType, currentLevelMeta, setValue])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (h: Hamlet) => {
    setEditing(h)
    setModalOpen(true)
  }

  const onSubmit = (values: HamletFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật đơn vị "${values.name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm đơn vị "${values.name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm mới thất bại'),
      })
    }
  }

  const handleDelete = (h: Hamlet) => {
    if (!window.confirm(`Bạn có chắc muốn xoá đơn vị "${h.name}"?`)) return
    deleteMutation.mutate(h.id, {
      onSuccess: () => toast.success(`Đã xoá đơn vị "${h.name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const parentFilterOptions = allUnits.filter((u) =>
    levelFilter ? u.level === Number(levelFilter) - 1 : u.level < 3,
  )
  const hasActiveFilters = Boolean(search || levelFilter || parentFilter)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-72">
            <Input
              placeholder="Tìm theo mã, tên đơn vị, người phụ trách..."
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
            aria-label="Lọc theo cấp đơn vị"
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value)
              setParentFilter('')
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
          >
            <option value="">Tất cả cấp đơn vị</option>
            {AREA_LEVELS.map((lv) => (
              <option key={lv.level} value={lv.level}>
                {lv.label}
              </option>
            ))}
          </select>

          {parentFilterOptions.length > 0 ? (
            <select
              aria-label="Lọc theo đơn vị cấp trên"
              value={parentFilter}
              onChange={(e) => {
                setParentFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
            >
              <option value="">Tất cả đơn vị cấp trên</option>
              {parentFilterOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} (Cấp {u.level})
                </option>
              ))}
            </select>
          ) : null}

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setLevelFilter('')
                setParentFilter('')
                setPage(1)
              }}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              Xoá lọc
            </button>
          ) : null}
        </div>
        {canCreate ? <Button onClick={openCreate}>+ Thêm đơn vị địa bàn</Button> : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="w-12 px-4 py-3 text-center">STT</th>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên đơn vị địa bàn</th>
                <th className="px-4 py-3">Cấp đơn vị</th>
                <th className="px-4 py-3">Đơn vị cấp trên</th>
                <th className="px-4 py-3">Người phụ trách</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 8 : 7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 8 : 7}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách đơn vị địa bàn.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 8 : 7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có đơn vị địa bàn nào trong phạm vi quản lý.
                  </td>
                </tr>
              ) : (
                data.data.map((h, idx) => {
                  const meta = getAreaLevelMeta(h.level)
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-center text-[13px] font-medium text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                          {h.code}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{h.name}</p>
                        <p className="text-xs text-slate-500">{getUnitTypeLabel(h.unit_type)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={meta.tone}>{meta.shortLabel}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{h.parent_name ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <p>{h.leader_name ?? '—'}</p>
                        {h.leader_phone ? (
                          <p className="text-[13px] text-slate-500">{h.leader_phone}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={h.is_active ? 'emerald' : 'red'} dot>
                          {h.is_active ? 'Hoạt động' : 'Ngừng'}
                        </Badge>
                      </td>
                      {hasRowActions ? (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canUpdate ? (
                              <ActionIconButton
                                icon="edit"
                                label="Sửa đơn vị địa bàn"
                                onClick={() => openEdit(h)}
                              />
                            ) : null}
                            {canDelete ? (
                              <ActionIconButton
                                icon="delete"
                                label="Xoá đơn vị địa bàn"
                                onClick={() => handleDelete(h)}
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
        title={editing ? 'Cập nhật đơn vị địa bàn' : 'Thêm đơn vị địa bàn mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Phân cấp &amp; Định danh đơn vị
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Cấp đơn vị *"
                error={errors.level?.message}
                {...register('level', { valueAsNumber: true })}
              >
                {AREA_LEVELS.map((lv) => (
                  <option key={lv.level} value={lv.level}>
                    {lv.label}
                  </option>
                ))}
              </Select>
              <Select
                label="Loại đơn vị *"
                error={errors.unit_type?.message}
                {...register('unit_type')}
              >
                {currentLevelMeta.unitTypes.map((ut) => (
                  <option key={ut.value} value={ut.value}>
                    {ut.label}
                  </option>
                ))}
              </Select>
            </div>

            {watchedLevel > 1 ? (
              <Select
                label={`Đơn vị cấp trên (${getAreaLevelMeta(watchedLevel - 1).shortLabel}) *`}
                error={errors.parent_id?.message}
                {...register('parent_id')}
              >
                <option value="">-- Chọn đơn vị cấp trên --</option>
                {eligibleParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </Select>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Mã đơn vị *"
                placeholder="VD: PHUONG-LX"
                error={errors.code?.message}
                {...register('code')}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Tên đơn vị địa bàn *"
                  placeholder="VD: Phường Long Xuyên / Khóm 1"
                  error={errors.name?.message}
                  {...register('name')}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Người phụ trách &amp; Trạng thái
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Người phụ trách"
                placeholder="Họ và tên"
                {...register('leader_name')}
              />
              <Input
                label="Điện thoại liên hệ"
                placeholder="Số điện thoại"
                {...register('leader_phone')}
              />
              <Input
                label="Thứ tự hiển thị"
                type="number"
                min={0}
                error={errors.sort_order?.message}
                {...register('sort_order', { valueAsNumber: true })}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                {...register('is_active')}
              />
              Đang hoạt động
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
