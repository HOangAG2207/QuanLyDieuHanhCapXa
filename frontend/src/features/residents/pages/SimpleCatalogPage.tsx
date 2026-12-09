import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreateEthnicity,
  useCreateReligion,
  useDeleteEthnicity,
  useDeleteReligion,
  useEthnicities,
  useReligions,
  useUpdateEthnicity,
  useUpdateReligion,
} from '../api'
import { catalogItemSchema, type CatalogItemFormValues } from '../schemas'
import type { CatalogItem } from '../types'

type CatalogKind = 'ethnicities' | 'religions'

const CATALOG_META: Record<
  CatalogKind,
  {
    title: string
    singular: string
    subtitle: string
    codePlaceholder: string
    namePlaceholder: string
  }
> = {
  ethnicities: {
    title: 'Danh mục dân tộc',
    singular: 'dân tộc',
    subtitle: 'Quản lý danh mục dân tộc dùng chung cho hồ sơ nhân khẩu.',
    codePlaceholder: 'VD: kinh, khmer, hoa...',
    namePlaceholder: 'VD: Kinh, Khmer, Hoa...',
  },
  religions: {
    title: 'Danh mục tôn giáo',
    singular: 'tôn giáo',
    subtitle: 'Quản lý danh mục tôn giáo dùng chung cho hồ sơ nhân khẩu.',
    codePlaceholder: 'VD: buddhism, catholicism...',
    namePlaceholder: 'VD: Phật giáo, Công giáo...',
  },
}

const PAGE_SIZE = 10

function normalizeVN(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
}

export function SimpleCatalogPage({ kind }: { kind: CatalogKind }) {
  const meta = CATALOG_META[kind]
  const canRead = useAuthStore((s) => s.hasPermission(`${kind}:read`))
  const canCreate = useAuthStore((s) => s.hasPermission(`${kind}:create`))
  const canUpdate = useAuthStore((s) => s.hasPermission(`${kind}:update`))
  const canDelete = useAuthStore((s) => s.hasPermission(`${kind}:delete`))
  const hasRowActions = canUpdate || canDelete

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogItem | null>(null)

  const ethQuery = useEthnicities(true)
  const relQuery = useReligions(true)
  const activeQuery = kind === 'ethnicities' ? ethQuery : relQuery

  const createEth = useCreateEthnicity()
  const updateEth = useUpdateEthnicity()
  const deleteEth = useDeleteEthnicity()
  const createRel = useCreateReligion()
  const updateRel = useUpdateReligion()
  const deleteRel = useDeleteReligion()

  const createMutation = kind === 'ethnicities' ? createEth : createRel
  const updateMutation = kind === 'ethnicities' ? updateEth : updateRel
  const deleteMutation = kind === 'ethnicities' ? deleteEth : deleteRel

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CatalogItemFormValues>({
    resolver: zodResolver(catalogItemSchema),
    defaultValues: { code: '', name: '', is_active: true },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        code: editing.code,
        name: editing.name,
        is_active: editing.is_active,
      })
    } else {
      reset({ code: '', name: '', is_active: true })
    }
  }, [modalOpen, editing, reset])

  const filtered = useMemo(() => {
    const items = activeQuery.data ?? []
    const q = normalizeVN(search)
    return items.filter((it) => {
      if (statusFilter === 'active' && !it.is_active) return false
      if (statusFilter === 'inactive' && it.is_active) return false
      if (!q) return true
      return normalizeVN(it.name).includes(q) || normalizeVN(it.code).includes(q)
    })
  }, [activeQuery.data, search, statusFilter])

  const total = filtered.length
  const pagedItems = useMemo(() => {
    const start = (page - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const selectableIds = useMemo(() => pagedItems.map((it) => it.id), [pagedItems])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        meta.singular,
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem <strong>{meta.title}</strong>. Vui lòng liên hệ quản trị hệ
        thống.
      </div>
    )
  }

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (item: CatalogItem) => {
    setEditing(item)
    setModalOpen(true)
  }

  const onSubmit = (values: CatalogItemFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật ${meta.singular} "${values.name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm ${meta.singular} "${values.name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm mới thất bại'),
      })
    }
  }

  const handleDelete = (item: CatalogItem) => {
    if (!window.confirm(`Bạn có chắc muốn xoá ${meta.singular} "${item.name}"?`)) return
    deleteMutation.mutate(item.id, {
      onSuccess: () => toast.success(`Đã xoá ${meta.singular} "${item.name}".`),
      onError: (err) =>
        toast.error(
          err instanceof ApiError
            ? err.message
            : 'Không thể xoá danh mục đang được sử dụng bởi nhân khẩu.',
        ),
    })
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{meta.title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{meta.subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-56">
            <Input
              placeholder={`Tìm mã, tên ${meta.singular}...`}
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
          <div className="w-40">
            <Select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Đang dùng</option>
              <option value="inactive">Ngừng dùng</option>
            </Select>
          </div>
          {search || statusFilter ? (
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
          <Button onClick={openCreate} className="shrink-0 whitespace-nowrap">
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
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên {meta.singular}</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeQuery.isPending ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 4 : 3)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : activeQuery.isError ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 4 : 3)}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được {meta.title.toLowerCase()}.
                  </td>
                </tr>
              ) : pagedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 4 : 3)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có dữ liệu {meta.singular} nào.
                  </td>
                </tr>
              ) : (
                pagedItems.map((item) => (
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
                          label={`Chọn ${meta.singular} ${item.name}`}
                          onChange={() => selection.toggleOne(item.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                        {item.code}
                      </code>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                    <td className="px-4 py-3">
                      <Badge color={item.is_active ? 'emerald' : 'red'} dot>
                        {item.is_active ? 'Đang dùng' : 'Ngừng dùng'}
                      </Badge>
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label={`Sửa ${meta.singular}`}
                              onClick={() => openEdit(item)}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label={`Xoá ${meta.singular}`}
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

        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
        />
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `Cập nhật ${meta.singular}` : `Thêm ${meta.singular} mới`}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <Input
              label="Mã danh mục *"
              placeholder={meta.codePlaceholder}
              error={errors.code?.message}
              {...register('code')}
            />
            <Input
              label={`Tên ${meta.singular} *`}
              placeholder={meta.namePlaceholder}
              error={errors.name?.message}
              {...register('name')}
            />
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                {...register('is_active')}
              />
              Đang sử dụng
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
