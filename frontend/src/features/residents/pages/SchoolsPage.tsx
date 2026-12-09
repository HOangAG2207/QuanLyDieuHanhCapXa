import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { Button } from '../../../components/ui/Button'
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
  useCreateSchool,
  useDeleteSchool,
  useHamlets,
  useSchoolLevels,
  useSchools,
  useSchoolTypes,
  useUpdateSchool,
} from '../api'
import {
  buildHamletTreeList,
  buildInactiveHamletIds,
  filterSelectableHamlets,
  formatHamletDisplayName,
  formatHamletOptionLabel,
} from '../areaLevels'
import { SchoolCatalogTab } from '../components/SchoolCatalogTab'
import { schoolSchema, type SchoolFormValues } from '../schemas'
import type { School } from '../types'

const PAGE_SIZE = 10

type SchoolPageTab = 'schools' | 'levels' | 'types'

const LEVEL_COLORS: Record<string, BadgeColor> = {
  preschool: 'amber',
  primary: 'emerald',
  secondary: 'sky',
  high_school: 'indigo',
  continuing: 'purple',
}

function getLevelColor(code: string): BadgeColor {
  return LEVEL_COLORS[code] ?? 'blue'
}

function getTypeColor(code: string): BadgeColor {
  if (code === 'public') return 'blue'
  if (code === 'private') return 'orange'
  return 'purple'
}

export function SchoolsPage() {
  const canReadSchools = useAuthStore((s) => s.hasPermission('schools:read'))
  const canReadLevels = useAuthStore((s) => s.hasPermission('school_levels:read'))
  const canReadTypes = useAuthStore((s) => s.hasPermission('school_types:read'))
  const canReadAny = canReadSchools || canReadLevels || canReadTypes

  const canCreate = useAuthStore((s) => s.hasPermission('schools:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('schools:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('schools:delete'))
  const hasRowActions = canUpdate || canDelete

  const defaultTab: SchoolPageTab = canReadSchools
    ? 'schools'
    : canReadLevels
      ? 'levels'
      : 'types'
  const [tab, setTab] = useState<SchoolPageTab>(defaultTab)
  const [search, setSearch] = useState('')
  const [hamletFilter, setHamletFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [draftHamlet, setDraftHamlet] = useState('')
  const [draftLevel, setDraftLevel] = useState('')
  const [draftType, setDraftType] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<School | null>(null)
  const [viewing, setViewing] = useState<School | null>(null)

  const { data, isPending, isError } = useSchools({
    search,
    hamletId: hamletFilter || undefined,
    schoolLevel: levelFilter || undefined,
    schoolType: typeFilter || undefined,
    page,
    pageSize,
    enabled: canReadSchools,
  })
  const { data: hamletsData } = useHamlets({ page: 1, pageSize: 200 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamletsData?.data ?? []), [hamletsData])
  const selectableHamletTree = useMemo(
    () => buildHamletTreeList(filterSelectableHamlets(hamletsData?.data ?? [], editing?.hamlet_id)),
    [hamletsData, editing?.hamlet_id],
  )
  const inactiveHamletIds = useMemo(
    () => buildInactiveHamletIds(hamletsData?.data ?? []),
    [hamletsData],
  )

  const { data: allLevels = [] } = useSchoolLevels(true, canReadSchools || canReadLevels)
  const { data: allTypes = [] } = useSchoolTypes(true, canReadSchools || canReadTypes)
  const activeLevels = useMemo(() => allLevels.filter((l) => l.is_active), [allLevels])
  const activeTypes = useMemo(() => allTypes.filter((t) => t.is_active), [allTypes])

  const levelNameMap = useMemo(
    () => new Map(allLevels.map((l) => [l.code, l.name])),
    [allLevels],
  )
  const typeNameMap = useMemo(() => new Map(allTypes.map((t) => [t.code, t.name])), [allTypes])

  const createMutation = useCreateSchool()
  const updateMutation = useUpdateSchool()
  const deleteMutation = useDeleteSchool()

  const selectableIds = useMemo(() => (data?.data ?? []).map((s) => s.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'trường học',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const form = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema),
    defaultValues: {
      hamlet_id: '',
      code: '',
      name: '',
      school_level: '',
      school_type: '',
      address_detail: '',
      note: '',
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.reset({
        hamlet_id: editing.hamlet_id ?? '',
        code: editing.code,
        name: editing.name,
        school_level: editing.school_level,
        school_type: editing.school_type,
        address_detail: editing.address_detail ?? '',
        note: editing.note ?? '',
      })
    } else {
      form.reset({
        hamlet_id: '',
        code: '',
        name: '',
        school_level: activeLevels[0]?.code ?? 'primary',
        school_type: activeTypes[0]?.code ?? 'public',
        address_detail: '',
        note: '',
      })
    }
  }, [modalOpen, editing, form, activeLevels, activeTypes])

  const onSubmit = (values: SchoolFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật "${values.name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật trường học thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm trường "${values.name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm trường học thất bại'),
      })
    }
  }

  const handleDelete = (item: School) => {
    if (!window.confirm(`Bạn có chắc muốn xoá "${item.name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá "${item.name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  const selectedHamletName = useMemo(
    () => (hamletsData?.data ?? []).find((h) => h.id === hamletFilter)?.name,
    [hamletsData, hamletFilter],
  )

  const activeFilterCount =
    (hamletFilter ? 1 : 0) + (levelFilter ? 1 : 0) + (typeFilter ? 1 : 0)
  const hasActiveFilters = Boolean(search) || activeFilterCount > 0

  const openFilterModal = () => {
    setDraftHamlet(hamletFilter)
    setDraftLevel(levelFilter)
    setDraftType(typeFilter)
    setFilterModalOpen(true)
  }

  const applyFilterModal = () => {
    setHamletFilter(draftHamlet)
    setLevelFilter(draftLevel)
    setTypeFilter(draftType)
    setPage(1)
    setFilterModalOpen(false)
  }

  const resetAllFilters = () => {
    setSearch('')
    setHamletFilter('')
    setLevelFilter('')
    setTypeFilter('')
    setPage(1)
  }

  if (!canReadAny) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem danh mục <strong>Trường học</strong>. Vui lòng liên hệ quản trị
        hệ thống.
      </div>
    )
  }

  const tabs: { key: SchoolPageTab; label: string; count?: number; icon: ReactNode }[] = [
    ...(canReadSchools
      ? [
          {
            key: 'schools' as const,
            label: 'Trường học',
            count: data?.meta.total,
            icon: (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
                aria-hidden="true"
              >
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            ),
          },
        ]
      : []),
    ...(canReadLevels
      ? [
          {
            key: 'levels' as const,
            label: 'Cấp học',
            count: allLevels.length,
            icon: (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
                aria-hidden="true"
              >
                <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
                <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
                <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
              </svg>
            ),
          },
        ]
      : []),
    ...(canReadTypes
      ? [
          {
            key: 'types' as const,
            label: 'Loại hình',
            count: allTypes.length,
            icon: (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
                aria-hidden="true"
              >
                <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
                <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
              </svg>
            ),
          },
        ]
      : []),
  ]

  const activeTab: SchoolPageTab = tabs.some((t) => t.key === tab) ? tab : defaultTab

  const colSpan = (canDelete ? 1 : 0) + 5

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Danh mục trường học trong tỉnh</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Quản lý danh mục trường học, cấp học và loại hình cơ sở giáo dục dùng chung trên địa bàn
          tỉnh.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => {
          const active = activeTab === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-primary-600 text-primary-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    active ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.count.toLocaleString('vi-VN')}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {activeTab === 'levels' ? (
        <SchoolCatalogTab key="levels" kind="levels" />
      ) : activeTab === 'types' ? (
        <SchoolCatalogTab key="types" kind="types" />
      ) : (
        <div className="space-y-4">
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <div className="w-full sm:w-72">
                  <Input
                    placeholder="Tìm mã trường, tên trường, địa chỉ..."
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

            {activeFilterCount > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                <span className="text-xs font-medium text-slate-500">Đang lọc:</span>
                {selectedHamletName ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    Đơn vị: {selectedHamletName}
                    <button
                      type="button"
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
                {levelFilter ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    Cấp học: {levelNameMap.get(levelFilter) ?? levelFilter}
                    <button
                      type="button"
                      onClick={() => {
                        setLevelFilter('')
                        setPage(1)
                      }}
                      className="ml-0.5 cursor-pointer text-slate-400 hover:text-slate-700"
                    >
                      ×
                    </button>
                  </span>
                ) : null}
                {typeFilter ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    Loại hình: {typeNameMap.get(typeFilter) ?? typeFilter}
                    <button
                      type="button"
                      onClick={() => {
                        setTypeFilter('')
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
                    <th className="px-4 py-3">Mã trường</th>
                    <th className="px-4 py-3">Tên trường &amp; Địa chỉ</th>
                    <th className="px-4 py-3">Cấp học</th>
                    <th className="px-4 py-3">Loại hình</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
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
                        Không tải được danh sách trường học.
                      </td>
                    </tr>
                  ) : data.data.length === 0 ? (
                    <tr>
                      <td colSpan={colSpan} className="px-4 py-8 text-center text-slate-500">
                        Chưa có trường học nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    data.data.map((s) => (
                      <tr
                        key={s.id}
                        className={
                          selection.selectedSet.has(s.id)
                            ? 'bg-primary-50/40'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        {canDelete ? (
                          <td className="px-4 py-3 text-center">
                            <RowCheckbox
                              checked={selection.selectedSet.has(s.id)}
                              label={`Chọn trường ${s.name}`}
                              onChange={() => selection.toggleOne(s.id)}
                            />
                          </td>
                        ) : null}
                        <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">
                          {s.code}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{s.name}</p>
                          <p className="text-[13px] text-slate-500">
                            {[
                              s.hamlet_name
                                ? formatHamletDisplayName(
                                    s.hamlet_name,
                                    !s.hamlet_id || !inactiveHamletIds.has(s.hamlet_id),
                                  )
                                : null,
                              s.address_detail,
                            ]
                              .filter(Boolean)
                              .join(' — ') || '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={getLevelColor(s.school_level)}>
                            {levelNameMap.get(s.school_level) ?? s.school_level}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge color={getTypeColor(s.school_type)}>
                            {typeNameMap.get(s.school_type) ?? s.school_type}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <ActionIconButton
                              icon="view"
                              label="Xem thông tin trường"
                              onClick={() => setViewing(s)}
                            />
                            {hasRowActions ? (
                              <>
                                {canUpdate ? (
                                  <ActionIconButton
                                    icon="edit"
                                    label="Sửa thông tin trường"
                                    onClick={() => {
                                      setEditing(s)
                                      setModalOpen(true)
                                    }}
                                  />
                                ) : null}
                                {canDelete ? (
                                  <ActionIconButton
                                    icon="delete"
                                    label="Xoá trường học"
                                    onClick={() => handleDelete(s)}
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
        </div>
      )}

      {/* Create / Edit School Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Cập nhật trường: ${editing.name}` : 'Thêm trường học mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Thông tin chung
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Mã trường *"
                placeholder="VD: TH-LX01"
                error={form.formState.errors.code?.message}
                {...form.register('code')}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Tên trường *"
                  placeholder="VD: Trường Tiểu học Lê Lợi"
                  error={form.formState.errors.name?.message}
                  {...form.register('name')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Cấp học *"
                error={form.formState.errors.school_level?.message}
                {...form.register('school_level')}
              >
                <option value="">-- Chọn cấp học --</option>
                {activeLevels.map((l) => (
                  <option key={l.id} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Loại hình *"
                error={form.formState.errors.school_type?.message}
                {...form.register('school_type')}
              >
                <option value="">-- Chọn loại hình --</option>
                {activeTypes.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <p className="text-xs font-bold tracking-wider text-primary-700 uppercase">
              Địa chỉ &amp; Ghi chú
            </p>
            <Select label="Đơn vị hành chính" {...form.register('hamlet_id')}>
              <option value="">-- Chọn đơn vị hành chính --</option>
              {selectableHamletTree.map(({ hamlet: h, depth }) => (
                <option key={h.id} value={h.id}>
                  {formatHamletOptionLabel(h, depth)}
                </option>
              ))}
            </Select>

            <Input
              label="Địa chỉ chi tiết"
              placeholder="Số nhà, đường, ấp/thôn/phường..."
              error={form.formState.errors.address_detail?.message}
              {...form.register('address_detail')}
            />

            <Textarea
              label="Ghi chú"
              rows={2}
              placeholder="Thông tin chuẩn quốc gia, quy mô lớp học..."
              {...form.register('note')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Thêm trường'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Detail Modal */}
      <Modal
        open={Boolean(viewing)}
        title={viewing ? `Thông tin trường: ${viewing.name}` : 'Thông tin trường'}
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-2xl"
      >
        {viewing ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-base font-bold text-slate-900">{viewing.name}</p>
                <p className="mt-0.5 font-mono text-xs text-slate-600">
                  Mã trường: {viewing.code}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge color={getLevelColor(viewing.school_level)}>
                  {levelNameMap.get(viewing.school_level) ?? viewing.school_level}
                </Badge>
                <Badge color={getTypeColor(viewing.school_type)}>
                  {typeNameMap.get(viewing.school_type) ?? viewing.school_type}
                </Badge>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Đơn vị hành chính</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {viewing.hamlet_name
                    ? formatHamletDisplayName(
                        viewing.hamlet_name,
                        !viewing.hamlet_id || !inactiveHamletIds.has(viewing.hamlet_id),
                      )
                    : '—'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Địa chỉ</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {viewing.address_detail ?? '—'}
                </dd>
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
                    setEditing(target)
                    setModalOpen(true)
                  }}
                >
                  Chỉnh sửa
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Filter Modal */}
      <Modal
        open={filterModalOpen}
        title="Bộ lọc trường học"
        onClose={() => setFilterModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <Select
              label="Đơn vị hành chính"
              value={draftHamlet}
              onChange={(e) => setDraftHamlet(e.target.value)}
            >
              <option value="">Tất cả đơn vị hành chính</option>
              {hamletTree.map(({ hamlet: h, depth }) => (
                <option key={h.id} value={h.id}>
                  {formatHamletOptionLabel(h, depth)}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Cấp học"
                value={draftLevel}
                onChange={(e) => setDraftLevel(e.target.value)}
              >
                <option value="">Tất cả cấp học</option>
                {allLevels.map((l) => (
                  <option key={l.id} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Loại hình"
                value={draftType}
                onChange={(e) => setDraftType(e.target.value)}
              >
                <option value="">Tất cả loại hình</option>
                {allTypes.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setDraftHamlet('')
                setDraftLevel('')
                setDraftType('')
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
