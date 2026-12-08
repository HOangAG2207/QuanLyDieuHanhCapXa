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
import { useCreateHamlet, useDeleteHamlet, useHamlets, useUpdateHamlet } from '../api'
import { hamletSchema, type HamletFormValues } from '../schemas'
import type { Hamlet } from '../types'

const PAGE_SIZE = 10

export function HamletTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('catalogs:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('catalogs:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('catalogs:delete'))
  const hasRowActions = canUpdate || canDelete
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Hamlet | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, isPending, isError } = useHamlets({ search, page, pageSize: PAGE_SIZE })
  const createMutation = useCreateHamlet()
  const updateMutation = useUpdateHamlet()
  const deleteMutation = useDeleteHamlet()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HamletFormValues>({
    resolver: zodResolver(hamletSchema),
    defaultValues: {
      code: '',
      name: '',
      leader_name: '',
      leader_phone: '',
      sort_order: 0,
      is_active: true,
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      reset({
        code: editing.code,
        name: editing.name,
        leader_name: editing.leader_name ?? '',
        leader_phone: editing.leader_phone ?? '',
        sort_order: editing.sort_order,
        is_active: editing.is_active,
      })
    } else {
      reset({
        code: '',
        name: '',
        leader_name: '',
        leader_phone: '',
        sort_order: 0,
        is_active: true,
      })
    }
  }, [modalOpen, editing, reset])

  const openCreate = () => {
    setActionError(null)
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (h: Hamlet) => {
    setActionError(null)
    setEditing(h)
    setModalOpen(true)
  }

  const onSubmit = (values: HamletFormValues) => {
    setActionError(null)
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => setModalOpen(false),
          onError: (err) =>
            setActionError(err instanceof ApiError ? err.message : 'Cập nhật thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => setModalOpen(false),
        onError: (err) =>
          setActionError(err instanceof ApiError ? err.message : 'Thêm mới thất bại'),
      })
    }
  }

  const handleDelete = (h: Hamlet) => {
    if (!window.confirm(`Bạn có chắc muốn xoá "${h.name}"?`)) return
    deleteMutation.mutate(h.id, {
      onError: (err) => window.alert(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Tìm theo mã, tên thôn/ấp, trưởng thôn..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        {canCreate ? <Button onClick={openCreate}>+ Thêm thôn / tổ dân phố</Button> : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Mã</th>
                <th className="px-4 py-3">Tên thôn / ấp / tổ dân phố</th>
                <th className="px-4 py-3">Trưởng thôn / Tổ trưởng</th>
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
                    Không tải được danh sách thôn/tổ dân phố.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 5 : 4}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có thôn / tổ dân phố nào.
                  </td>
                </tr>
              ) : (
                data.data.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {h.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{h.name}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{h.leader_name ?? '—'}</p>
                      {h.leader_phone ? (
                        <p className="text-xs text-slate-500">{h.leader_phone}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          h.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {h.is_active ? 'Hoạt động' : 'Ngừng'}
                      </span>
                    </td>
                    {hasRowActions ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa thôn / tổ dân phố"
                              onClick={() => openEdit(h)}
                            />
                          ) : null}
                          {canDelete ? (
                            <ActionIconButton
                              icon="delete"
                              label="Xoá thôn / tổ dân phố"
                              onClick={() => handleDelete(h)}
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
        title={editing ? 'Cập nhật thôn / tổ dân phố' : 'Thêm thôn / tổ dân phố'}
        onClose={() => setModalOpen(false)}
      >
        {actionError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {actionError}
          </div>
        ) : null}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Mã *"
              placeholder="VD: THON-1"
              error={errors.code?.message}
              {...register('code')}
            />
            <Input
              label="Thứ tự hiển thị"
              type="number"
              min={0}
              error={errors.sort_order?.message}
              {...register('sort_order', { valueAsNumber: true })}
            />
          </div>
          <Input
            label="Tên thôn / ấp / tổ dân phố *"
            placeholder="VD: Thôn 1"
            error={errors.name?.message}
            {...register('name')}
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input label="Trưởng thôn / Tổ trưởng" {...register('leader_name')} />
            <Input label="Điện thoại liên hệ" {...register('leader_phone')} />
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
              {editing ? 'Lưu thay đổi' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
