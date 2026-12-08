import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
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
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, isPending, isError } = useDepartments({ search, page, pageSize: PAGE_SIZE })
  const createMutation = useCreateDepartment()
  const updateMutation = useUpdateDepartment()
  const deleteMutation = useDeleteDepartment()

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
    setActionError(null)
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (dept: Department) => {
    setActionError(null)
    setEditing(dept)
    setModalOpen(true)
  }

  const onSubmit = (values: DepartmentFormValues) => {
    setActionError(null)
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => setModalOpen(false),
          onError: (err) =>
            setActionError(err instanceof ApiError ? err.message : 'Cập nhật phòng ban thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => setModalOpen(false),
        onError: (err) =>
          setActionError(err instanceof ApiError ? err.message : 'Thêm phòng ban thất bại'),
      })
    }
  }

  const handleDelete = (dept: Department) => {
    if (!window.confirm(`Bạn có chắc muốn xoá phòng ban "${dept.name}"?`)) return
    deleteMutation.mutate(dept.id, {
      onError: (err) =>
        window.alert(err instanceof ApiError ? err.message : 'Xoá phòng ban thất bại'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Tìm theo mã hoặc tên phòng ban..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        {canCreate ? <Button onClick={openCreate}>+ Thêm phòng ban</Button> : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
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
                    colSpan={hasRowActions ? 5 : 4}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 5 : 4}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách phòng ban.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 5 : 4}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có phòng ban nào.
                  </td>
                </tr>
              ) : (
                data.data.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {dept.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{dept.name}</td>
                    <td className="px-4 py-3 text-slate-600">{dept.description ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          dept.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {dept.is_active ? 'Hoạt động' : 'Ngừng hoạt động'}
                      </span>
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
          />
        ) : null}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật phòng ban' : 'Thêm phòng ban mới'}
        onClose={() => setModalOpen(false)}
      >
        {actionError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {actionError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
          <div className="space-y-1">
            <label htmlFor="dept-desc" className="block text-sm font-medium text-slate-700">
              Mô tả
            </label>
            <textarea
              id="dept-desc"
              rows={3}
              placeholder="Chức năng, nhiệm vụ..."
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
              {...register('description')}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="size-4 rounded border-slate-300" {...register('is_active')} />
            Đang hoạt động
          </label>

          <div className="flex justify-end gap-2 pt-2">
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
