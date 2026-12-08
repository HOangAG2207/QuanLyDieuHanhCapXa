import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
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
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Hamlet | null>(null)

  const { data, isPending, isError } = useHamlets({ search, page, pageSize })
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
            toast.success(`Đã cập nhật "${values.name}".`)
            setModalOpen(false)
          },
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : 'Cập nhật thất bại'),
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          toast.success(`Đã thêm "${values.name}".`)
          setModalOpen(false)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Thêm mới thất bại'),
      })
    }
  }

  const handleDelete = (h: Hamlet) => {
    if (!window.confirm(`Bạn có chắc muốn xoá "${h.name}"?`)) return
    deleteMutation.mutate(h.id, {
      onSuccess: () => toast.success(`Đã xoá "${h.name}".`),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-80">
            <Input
              placeholder="Tìm theo mã, tên thôn/ấp, trưởng thôn..."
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
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setPage(1)
              }}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              Xoá lọc
            </button>
          ) : null}
        </div>
        {canCreate ? <Button onClick={openCreate}>+ Thêm thôn / tổ dân phố</Button> : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="w-12 px-4 py-3 text-center">STT</th>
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
                    Không tải được danh sách thôn/tổ dân phố.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 6 : 5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có thôn / tổ dân phố nào.
                  </td>
                </tr>
              ) : (
                data.data.map((h, idx) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center text-[13px] font-medium text-slate-500">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[13px] font-semibold text-slate-700">
                        {h.code}
                      </code>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{h.name}</td>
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
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        ) : null}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật thôn / tổ dân phố' : 'Thêm thôn / tổ dân phố'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Trưởng thôn / Tổ trưởng"
              placeholder="Họ và tên"
              {...register('leader_name')}
            />
            <Input
              label="Điện thoại liên hệ"
              placeholder="Số điện thoại"
              {...register('leader_phone')}
            />
          </div>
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
              {editing ? 'Lưu thay đổi' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
