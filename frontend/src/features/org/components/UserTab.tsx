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
  useCreateUser,
  useDeleteUser,
  useDepartments,
  useResetUserPassword,
  useRoles,
  useUpdateUser,
  useUsers,
} from '../api'
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  type CreateUserFormValues,
  type ResetPasswordFormValues,
  type UpdateUserFormValues,
} from '../schemas'
import type { OrgUser } from '../types'

const PAGE_SIZE = 10

export function UserTab() {
  const currentUser = useAuthStore((s) => s.user)
  const canCreate = useAuthStore((s) => s.hasPermission('users:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('users:update'))
  const canResetPassword = useAuthStore((s) => s.hasPermission('users:reset_password'))
  const canDelete = useAuthStore((s) => s.hasPermission('users:delete'))
  const hasRowActions = canUpdate || canResetPassword || canDelete
  const canReadRoles = useAuthStore((s) => s.hasPermission('roles:read'))

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [page, setPage] = useState(1)

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<OrgUser | null>(null)
  const [resettingUser, setResettingUser] = useState<OrgUser | null>(null)
  const [modalError, setModalError] = useState<string | null>(null)

  const { data, isPending, isError } = useUsers({
    search,
    departmentId: departmentFilter || undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const { data: deptData } = useDepartments({ page: 1, pageSize: 100 })
  const { data: roles = [] } = useRoles(canReadRoles)

  const createMutation = useCreateUser()
  const updateMutation = useUpdateUser()
  const resetPwdMutation = useResetUserPassword()
  const deleteMutation = useDeleteUser()

  const createForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: '',
      password: '',
      full_name: '',
      email: '',
      phone: '',
      position: '',
      department_id: '',
      is_active: true,
      role_ids: [],
    },
  })

  const editForm = useForm<UpdateUserFormValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      position: '',
      department_id: '',
      is_active: true,
      role_ids: [],
    },
  })

  const pwdForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { new_password: '' },
  })

  useEffect(() => {
    if (!editing) return
    const matchedRoleIDs = roles
      .filter((r) => editing.roles.includes(r.code))
      .map((r) => r.id)
    editForm.reset({
      full_name: editing.full_name,
      email: editing.email ?? '',
      phone: editing.phone ?? '',
      position: editing.position ?? '',
      department_id: editing.department_id ?? '',
      is_active: editing.is_active,
      role_ids: matchedRoleIDs,
    })
  }, [editing, roles, editForm])

  const openCreate = () => {
    setModalError(null)
    createForm.reset({
      username: '',
      password: '',
      full_name: '',
      email: '',
      phone: '',
      position: '',
      department_id: '',
      is_active: true,
      role_ids: [],
    })
    setCreateOpen(true)
  }

  const handleCreate = (values: CreateUserFormValues) => {
    setModalError(null)
    createMutation.mutate(values, {
      onSuccess: () => setCreateOpen(false),
      onError: (err) =>
        setModalError(err instanceof ApiError ? err.message : 'Tạo tài khoản thất bại'),
    })
  }

  const handleUpdate = (values: UpdateUserFormValues) => {
    if (!editing) return
    setModalError(null)
    updateMutation.mutate(
      { id: editing.id, values },
      {
        onSuccess: () => setEditing(null),
        onError: (err) =>
          setModalError(err instanceof ApiError ? err.message : 'Cập nhật tài khoản thất bại'),
      },
    )
  }

  const handleResetPassword = (values: ResetPasswordFormValues) => {
    if (!resettingUser) return
    setModalError(null)
    resetPwdMutation.mutate(
      { id: resettingUser.id, values },
      {
        onSuccess: () => {
          setResettingUser(null)
          pwdForm.reset({ new_password: '' })
        },
        onError: (err) =>
          setModalError(err instanceof ApiError ? err.message : 'Đặt lại mật khẩu thất bại'),
      },
    )
  }

  const handleDelete = (user: OrgUser) => {
    if (!window.confirm(`Bạn có chắc muốn xoá tài khoản "${user.full_name}" (${user.username})?`)) {
      return
    }
    deleteMutation.mutate(user.id, {
      onError: (err) =>
        window.alert(err instanceof ApiError ? err.message : 'Xoá người dùng thất bại'),
    })
  }

  const departments = deptData?.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64">
            <Input
              placeholder="Tìm tên đăng nhập, họ tên..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            aria-label="Lọc theo phòng ban"
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
          >
            <option value="">Tất cả phòng ban</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {canCreate ? <Button onClick={openCreate}>+ Thêm cán bộ</Button> : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Tài khoản</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Phòng ban / Chức vụ</th>
                <th className="px-4 py-3">Vai trò</th>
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
                    Không tải được danh sách người dùng.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasRowActions ? 6 : 5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có người dùng nào.
                  </td>
                </tr>
              ) : (
                data.data.map((u) => {
                  const isSelf = currentUser?.id === u.id
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                        {u.username}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{u.full_name}</p>
                        {u.email ? <p className="text-xs text-slate-500">{u.email}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <p>{u.department_name ?? '—'}</p>
                        {u.position ? <p className="text-xs text-slate-500">{u.position}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.length === 0 ? (
                            <span className="text-xs text-slate-400">Chưa gán</span>
                          ) : (
                            u.roles.map((code) => (
                              <span
                                key={code}
                                className="rounded bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-700"
                              >
                                {roles.find((r) => r.code === code)?.name ?? code}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {u.is_active ? 'Hoạt động' : 'Đã khoá'}
                        </span>
                      </td>
                      {hasRowActions ? (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canUpdate ? (
                              <ActionIconButton
                                icon="edit"
                                label="Sửa thông tin cán bộ"
                                onClick={() => {
                                  setModalError(null)
                                  setEditing(u)
                                }}
                              />
                            ) : null}
                            {canResetPassword ? (
                              <ActionIconButton
                                icon="key"
                                label="Đặt lại mật khẩu"
                                onClick={() => {
                                  setModalError(null)
                                  pwdForm.reset({ new_password: '' })
                                  setResettingUser(u)
                                }}
                              />
                            ) : null}
                            {canDelete && !isSelf ? (
                              <ActionIconButton
                                icon="delete"
                                label="Xoá tài khoản"
                                onClick={() => handleDelete(u)}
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
          />
        ) : null}
      </div>

      {/* Create user modal */}
      <Modal open={createOpen} title="Thêm tài khoản cán bộ" onClose={() => setCreateOpen(false)}>
        {modalError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {modalError}
          </div>
        ) : null}
        <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-3.5" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Tên đăng nhập *"
              placeholder="VD: canbo.tutu"
              error={createForm.formState.errors.username?.message}
              {...createForm.register('username')}
            />
            <Input
              label="Mật khẩu *"
              type="password"
              placeholder="Tối thiểu 8 ký tự"
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
          </div>
          <Input
            label="Họ và tên *"
            error={createForm.formState.errors.full_name?.message}
            {...createForm.register('full_name')}
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              error={createForm.formState.errors.email?.message}
              {...createForm.register('email')}
            />
            <Input label="Điện thoại" {...createForm.register('phone')} />
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="create-dept" className="block text-sm font-medium text-slate-700">
                Phòng ban
              </label>
              <select
                id="create-dept"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...createForm.register('department_id')}
              >
                <option value="">-- Chưa chọn --</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <Input label="Chức vụ" {...createForm.register('position')} />
          </div>

          {roles.length > 0 ? (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium text-slate-700">Vai trò</legend>
              <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 p-3 sm:grid-cols-2">
                {roles.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      value={r.id}
                      className="size-4 rounded border-slate-300"
                      {...createForm.register('role_ids')}
                    />
                    {r.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300"
              {...createForm.register('is_active')}
            />
            Kích hoạt tài khoản
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Tạo tài khoản
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit user modal */}
      <Modal
        open={Boolean(editing)}
        title={editing ? `Cập nhật: ${editing.username}` : 'Cập nhật cán bộ'}
        onClose={() => setEditing(null)}
      >
        {modalError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {modalError}
          </div>
        ) : null}
        <form onSubmit={editForm.handleSubmit(handleUpdate)} className="space-y-3.5" noValidate>
          <Input
            label="Họ và tên *"
            error={editForm.formState.errors.full_name?.message}
            {...editForm.register('full_name')}
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              error={editForm.formState.errors.email?.message}
              {...editForm.register('email')}
            />
            <Input label="Điện thoại" {...editForm.register('phone')} />
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="edit-dept" className="block text-sm font-medium text-slate-700">
                Phòng ban
              </label>
              <select
                id="edit-dept"
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                {...editForm.register('department_id')}
              >
                <option value="">-- Chưa chọn --</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <Input label="Chức vụ" {...editForm.register('position')} />
          </div>

          {roles.length > 0 ? (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium text-slate-700">Vai trò</legend>
              <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 p-3 sm:grid-cols-2">
                {roles.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      value={r.id}
                      className="size-4 rounded border-slate-300"
                      {...editForm.register('role_ids')}
                    />
                    {r.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={editing?.id === currentUser?.id}
              className="size-4 rounded border-slate-300"
              {...editForm.register('is_active')}
            />
            Đang hoạt động
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              Huỷ
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset password modal */}
      <Modal
        open={Boolean(resettingUser)}
        title={resettingUser ? `Đặt lại mật khẩu: ${resettingUser.username}` : 'Đặt lại mật khẩu'}
        onClose={() => setResettingUser(null)}
      >
        {modalError ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {modalError}
          </div>
        ) : null}
        <form onSubmit={pwdForm.handleSubmit(handleResetPassword)} className="space-y-4" noValidate>
          <Input
            label="Mật khẩu mới *"
            type="password"
            placeholder="Tối thiểu 8 ký tự"
            error={pwdForm.formState.errors.new_password?.message}
            {...pwdForm.register('new_password')}
          />
          <p className="text-xs text-slate-500">
            Sau khi đặt lại mật khẩu, toàn bộ phiên đăng nhập cũ của tài khoản này sẽ bị thu hồi.
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setResettingUser(null)}>
              Huỷ
            </Button>
            <Button type="submit" loading={resetPwdMutation.isPending}>
              Xác nhận
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
