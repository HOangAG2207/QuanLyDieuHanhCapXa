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
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreateDepartment,
  useDeleteDepartment,
  useDepartments,
  useUpdateDepartment,
} from '../api'
import { departmentSchema, type DepartmentFormValues } from '../schemas'
import type { Department } from '../types'

const PAGE_SIZE = 10

export function DepartmentTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('departments:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('departments:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('departments:delete'))
  const hasRowActions = canUpdate || canDelete
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)

  const { data, isPending, isError } = useDepartments({ search, page, pageSize })
  const createMutation = useCreateDepartment()
  const updateMutation = useUpdateDepartment()
  const deleteMutation = useDeleteDepartment()

  const selectableIds = useMemo(() => (data?.data ?? []).map((d) => d.id), [data])
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'phòng ban',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { code: '', name: '', description: '', is_active: true },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        code: editing.code,
        name: editing.name,
        description: editing.description ?? '',
        is_active: editing.is_active,
      })
    } else {
      reset({ code: '', name: '', description: '', is_active: true })
    }
  }, [modalOpen, editing, reset])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (dept: Department) => {
    setEditing(dept)
    setModalOpen(true)
  }

  const onSubmit = (values: DepartmentFormValues) => {
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            toast.success(`Đã cập nhật phòng ban "${values.name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật phòng ban thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm phòng ban "${values.name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm phòng ban thất bại'),
      })
    }
  }

  const handleDelete = (dept: Department) => {
    if (!window.confirm(`Bạn có chắc muốn xoá phòng ban "${dept.name}"?`)) return
    deleteMutation.mutate(dept.id, {
      onSuccess: () => toast.success(`Đã xoá phòng ban "${dept.name}".`),
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : 'Xoá phòng ban thất bại'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-56">
            <Input
              placeholder="Tìm mã, tên phòng ban..."
              value={search}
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

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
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
                <th className="px-4 py-3">Mã phòng</th>
                <th className="px-4 py-3">Tên phòng ban</th>
                <th className="px-4 py-3">Mô tả</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 5 : 4)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 5 : 4)}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách phòng ban.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 5 : 4)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có phòng ban nào.
                  </td>
                </tr>
              ) : (
                data.data.map((dept) => (
                  <tr
                    key={dept.id}
                    className={
                      selection.selectedSet.has(dept.id)
                        ? 'bg-primary-50/40'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(dept.id)}
                          label={`Chọn phòng ban ${dept.name}`}
                          onChange={() => selection.toggleOne(dept.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {dept.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{dept.name}</td>
                    <td className="px-4 py-3 text-slate-600">{dept.description ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge color={dept.is_active ? 'emerald' : 'red'} dot>
                        {dept.is_active ? 'Hoạt động' : 'Ngừng hoạt động'}
                      </Badge>
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa phòng ban"
                              onClick={() => openEdit(dept)}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label="Xoá phòng ban"
                              onClick={() => handleDelete(dept)}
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
        title={editing ? 'Cập nhật phòng ban' : 'Thêm phòng ban mới'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mã phòng ban *"
              placeholder="VD: VP-UBND"
              error={errors.code?.message}
              {...register('code')}
            />
            <Input
              label="Tên phòng ban *"
              placeholder="VD: Văn phòng HĐND và UBND"
              error={errors.name?.message}
              {...register('name')}
            />
          </div>
          <Textarea
            label="Mô tả"
            rows={3}
            placeholder="Chức năng, nhiệm vụ..."
            {...register('description')}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
              {...register('is_active')}
            />
            Đang hoạt động
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editing ? 'Lưu thay đổi' : 'Tạo phòng ban'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
