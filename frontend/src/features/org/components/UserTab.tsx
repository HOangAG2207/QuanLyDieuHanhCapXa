import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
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
  useCreateUser,
  useDeleteUser,
  useDepartments,
  useResetUserPassword,
  useRoles,
  useUpdateUser,
  useUsers,
} from '../api'
import { useHamlets } from '../../residents/api'
import { buildHamletTreeList, getAreaLevelMeta } from '../../residents/areaLevels'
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

type UserModalTab = 'info' | 'roles' | 'areas'

function ModalTabBar({
  activeTab,
  onChange,
  hasInfoError,
  rolesCount,
  areasCount,
}: {
  activeTab: UserModalTab
  onChange: (tab: UserModalTab) => void
  hasInfoError: boolean
  rolesCount: number
  areasCount: number
}) {
  const tabs: { key: UserModalTab; label: string; count?: number; dotError?: boolean }[] = [
    { key: 'info', label: 'Thông tin cán bộ', dotError: hasInfoError },
    { key: 'roles', label: 'Vai trò', count: rolesCount },
    { key: 'areas', label: 'Đơn vị quản lý', count: areasCount },
  ]
  return (
    <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
      {tabs.map((t) => {
        const active = activeTab === t.key
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              active
                ? 'bg-primary-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>{t.label}</span>
            {t.dotError ? (
              <span
                className={`size-2 rounded-full ${active ? 'bg-amber-300' : 'bg-red-500'}`}
                title="Có lỗi nhập liệu"
              />
            ) : null}
            {t.count !== undefined ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

function roleBadgeColor(code: string): BadgeColor {
  if (code === 'superAdmin') return 'red'
  if (code === 'admin') return 'orange'
  if (code === 'leader') return 'indigo'
  if (code === 'officer') return 'sky'
  return 'purple'
}

function isSuperAdminUser(u?: { username?: string; roles?: string[] } | null): boolean {
  if (!u) return false
  return u.username?.toLowerCase() === 'superadmin' || Boolean(u.roles?.includes('superAdmin'))
}

export function UserTab() {
  const currentUser = useAuthStore((s) => s.user)
  const isCurrentUserSuperAdmin = isSuperAdminUser(currentUser)
  const canCreate = useAuthStore((s) => s.hasPermission('users:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('users:update'))
  const canResetPassword = useAuthStore((s) => s.hasPermission('users:reset_password'))
  const canDelete = useAuthStore((s) => s.hasPermission('users:delete'))
  const hasRowActions = canUpdate || canResetPassword || canDelete
  const canReadRoles = useAuthStore((s) => s.hasPermission('roles:read'))

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<OrgUser | null>(null)
  const [resettingUser, setResettingUser] = useState<OrgUser | null>(null)
  const [createTab, setCreateTab] = useState<UserModalTab>('info')
  const [editTab, setEditTab] = useState<UserModalTab>('info')
  const [areaSearch, setAreaSearch] = useState('')

  const { data, isPending, isError } = useUsers({
    search,
    departmentId: departmentFilter || undefined,
    page,
    pageSize,
  })
  const { data: deptData } = useDepartments({ page: 1, pageSize: 100 })
  const { data: roles = [] } = useRoles(canReadRoles)
  const { data: hamletsData } = useHamlets({
    unscoped: true,
    page: 1,
    pageSize: 200,
  })
  const hamletTree = buildHamletTreeList(hamletsData?.data ?? [])

  const createMutation = useCreateUser()
  const updateMutation = useUpdateUser()
  const resetPwdMutation = useResetUserPassword()
  const deleteMutation = useDeleteUser()

  const selectableIds = useMemo(
    () =>
      (data?.data ?? [])
        .filter((u) => u.id !== currentUser?.id && !isSuperAdminUser(u))
        .map((u) => u.id),
    [data, currentUser?.id],
  )
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'tài khoản cán bộ',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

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
      managed_hamlet_ids: [],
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
      managed_hamlet_ids: [],
    },
  })

  const pwdForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { new_password: '' },
  })

  const createSelectedRoles = useWatch({ control: createForm.control, name: 'role_ids' }) ?? []
  const createSelectedAreas =
    useWatch({ control: createForm.control, name: 'managed_hamlet_ids' }) ?? []
  const editSelectedRoles = useWatch({ control: editForm.control, name: 'role_ids' }) ?? []
  const editSelectedAreas =
    useWatch({ control: editForm.control, name: 'managed_hamlet_ids' }) ?? []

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
      managed_hamlet_ids: editing.managed_hamlet_ids ?? [],
    })
  }, [editing, roles, editForm])

  const openCreate = () => {
    setCreateTab('info')
    setAreaSearch('')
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
      managed_hamlet_ids: [],
    })
    setCreateOpen(true)
  }

  const openEdit = (u: OrgUser) => {
    setEditTab('info')
    setAreaSearch('')
    setEditing(u)
  }

  const handleCreate = (values: CreateUserFormValues) => {
    createMutation.mutate(values, {
      onSuccess: () => {
        toast.success(`Đã tạo tài khoản "${values.username}".`)
        setCreateOpen(false)
      },
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : 'Tạo tài khoản thất bại'),
    })
  }

  const handleUpdate = (values: UpdateUserFormValues) => {
    if (!editing) return
    updateMutation.mutate(
      { id: editing.id, values },
      {
        onSuccess: () => {
          toast.success(`Đã cập nhật tài khoản "${editing.username}".`)
          setEditing(null)
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Cập nhật tài khoản thất bại'),
      },
    )
  }

  const handleResetPassword = (values: ResetPasswordFormValues) => {
    if (!resettingUser) return
    resetPwdMutation.mutate(
      { id: resettingUser.id, values },
      {
        onSuccess: () => {
          toast.success(`Đã đặt lại mật khẩu cho "${resettingUser.username}".`)
          setResettingUser(null)
          pwdForm.reset({ new_password: '' })
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Đặt lại mật khẩu thất bại'),
      },
    )
  }

  const handleDelete = (user: OrgUser) => {
    if (!window.confirm(`Bạn có chắc muốn xoá tài khoản "${user.full_name}" (${user.username})?`)) {
      return
    }
    deleteMutation.mutate(user.id, {
      onSuccess: () => toast.success(`Đã xoá tài khoản "${user.username}".`),
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : 'Xoá người dùng thất bại'),
    })
  }

  const departments = deptData?.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:w-56">
            <Input
              placeholder="Tìm tên đăng nhập, họ tên..."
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
          <div className="w-44">
            <Select
              aria-label="Lọc theo phòng ban"
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả phòng ban</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>
          {search || departmentFilter ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setDepartmentFilter('')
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
                <th className="px-4 py-3">Tài khoản</th>
                <th className="px-4 py-3">Họ và tên</th>
                <th className="px-4 py-3">Phòng ban / Chức vụ</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Đơn vị quản lý</th>
                <th className="px-4 py-3">Trạng thái</th>
                {hasRowActions ? <th className="px-4 py-3 text-right">Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 7 : 6)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 7 : 6)}
                    className="px-4 py-8 text-center text-red-600"
                  >
                    Không tải được danh sách người dùng.
                  </td>
                </tr>
              ) : data.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={(canDelete ? 1 : 0) + (hasRowActions ? 7 : 6)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Chưa có người dùng nào.
                  </td>
                </tr>
              ) : (
                data.data.map((u) => {
                  const isSelf = currentUser?.id === u.id
                  const isTargetSuperAdmin = isSuperAdminUser(u)
                  const canEditRow = canUpdate && !isTargetSuperAdmin
                  const canResetRow =
                    canResetPassword && (!isTargetSuperAdmin || isCurrentUserSuperAdmin)
                  const canDeleteRow = canDelete && !isSelf && !isTargetSuperAdmin
                  const managedHamlets = u.managed_hamlets ?? []
                  return (
                    <tr
                      key={u.id}
                      className={
                        selection.selectedSet.has(u.id) ? 'bg-primary-50/40' : 'hover:bg-slate-50/70'
                      }
                    >
                      {canDelete ? (
                        <td className="px-4 py-3 text-center">
                          <RowCheckbox
                            checked={selection.selectedSet.has(u.id)}
                            disabled={isSelf || isTargetSuperAdmin}
                            label={`Chọn tài khoản ${u.username}`}
                            onChange={() => selection.toggleOne(u.id)}
                          />
                        </td>
                      ) : null}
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
                              <Badge key={code} color={roleBadgeColor(code)}>
                                {roles.find((r) => r.code === code)?.name ?? code}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {isTargetSuperAdmin ? (
                          <Badge color="indigo" dot>
                            Toàn hệ thống
                          </Badge>
                        ) : managedHamlets.length === 0 ? (
                          <span className="text-xs text-slate-400">Chưa gán</span>
                        ) : (
                          <span title={managedHamlets.map((h) => h.name).join(', ')}>
                            <Badge color="blue">{managedHamlets.length} đơn vị</Badge>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge color={u.is_active ? 'emerald' : 'red'} dot>
                          {u.is_active ? 'Hoạt động' : 'Đã khoá'}
                        </Badge>
                      </td>
                      {hasRowActions ? (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canEditRow ? (
                              <ActionIconButton
                                icon="edit"
                                label="Sửa thông tin cán bộ"
                                onClick={() => openEdit(u)}
                              />
                            ) : null}
                            {canResetRow ? (
                              <ActionIconButton
                                icon="key"
                                label="Đặt lại mật khẩu"
                                onClick={() => {
                                  pwdForm.reset({ new_password: '' })
                                  setResettingUser(u)
                                }}
                              />
                            ) : null}
                            {canDeleteRow ? (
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
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        ) : null}
      </div>

      {/* Create user modal */}
      <Modal
        open={createOpen}
        title="Thêm tài khoản cán bộ"
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={createForm.handleSubmit(handleCreate, () => setCreateTab('info'))}
          className="space-y-4"
          noValidate
        >
          <ModalTabBar
            activeTab={createTab}
            onChange={setCreateTab}
            hasInfoError={Boolean(
              createForm.formState.errors.username ||
                createForm.formState.errors.password ||
                createForm.formState.errors.full_name ||
                createForm.formState.errors.email,
            )}
            rolesCount={createSelectedRoles.length}
            areasCount={createSelectedAreas.length}
          />

          {/* Tab 1: Thông tin cán bộ */}
          <div
            className={
              createTab === 'info'
                ? 'space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              placeholder="Nhập họ và tên đầy đủ"
              error={createForm.formState.errors.full_name?.message}
              {...createForm.register('full_name')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Email"
                type="email"
                placeholder="email@xa.gov.vn"
                error={createForm.formState.errors.email?.message}
                {...createForm.register('email')}
              />
              <Input
                label="Điện thoại"
                placeholder="Nhập số điện thoại"
                {...createForm.register('phone')}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Phòng ban" {...createForm.register('department_id')}>
                <option value="">-- Chưa chọn --</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Chức vụ"
                placeholder="VD: Công chức Tư pháp"
                {...createForm.register('position')}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                {...createForm.register('is_active')}
              />
              Kích hoạt tài khoản
            </label>
          </div>

          {/* Tab 2: Vai trò */}
          <div
            className={
              createTab === 'roles'
                ? 'space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <p className="text-xs text-slate-500">
              Chọn một hoặc nhiều vai trò để cấp quyền chức năng cho tài khoản.
            </p>
            {roles.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Chưa có vai trò nào.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {roles.map((r) => (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition-colors hover:border-primary-300 hover:bg-primary-50/30"
                  >
                    <input
                      type="checkbox"
                      value={r.id}
                      className="mt-0.5 size-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                      {...createForm.register('role_ids')}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{r.name}</p>
                      {r.description ? (
                        <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>
                      ) : null}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Tab 3: Đơn vị quản lý */}
          <div
            className={
              createTab === 'areas'
                ? 'space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <p className="text-xs text-slate-500">
              Chọn một hoặc nhiều đơn vị địa bàn quản lý. Chọn đơn vị cấp trên sẽ tự động quản lý
              toàn bộ đơn vị cấp dưới. Tài khoản vai trò Quản trị hệ thống mặc định quản lý toàn hệ
              thống.
            </p>
            <Input
              placeholder="Tìm nhanh theo tên hoặc mã đơn vị..."
              value={areaSearch}
              onChange={(e) => setAreaSearch(e.target.value)}
              onClear={() => setAreaSearch('')}
            />
            {hamletTree.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                Chưa có đơn vị địa bàn nào.
              </p>
            ) : (
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                {hamletTree.map(({ hamlet: h, depth }) => {
                  const meta = getAreaLevelMeta(h.level)
                  const q = areaSearch.trim().toLowerCase()
                  const matches =
                    !q || h.name.toLowerCase().includes(q) || h.code.toLowerCase().includes(q)
                  return (
                    <label
                      key={h.id}
                      style={{ paddingLeft: `${depth * 18}px` }}
                      className={
                        matches
                          ? 'flex cursor-pointer items-center gap-2 rounded py-1 text-sm text-slate-700 hover:bg-white/80'
                          : 'hidden'
                      }
                    >
                      <input
                        type="checkbox"
                        value={h.id}
                        className="size-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                        {...createForm.register('managed_hamlet_ids')}
                      />
                      <span className="font-medium text-slate-800">{h.name}</span>
                      <Badge color={meta.tone}>Cấp {h.level}</Badge>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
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
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={editForm.handleSubmit(handleUpdate, () => setEditTab('info'))}
          className="space-y-4"
          noValidate
        >
          <ModalTabBar
            activeTab={editTab}
            onChange={setEditTab}
            hasInfoError={Boolean(
              editForm.formState.errors.full_name || editForm.formState.errors.email,
            )}
            rolesCount={editSelectedRoles.length}
            areasCount={editSelectedAreas.length}
          />

          {/* Tab 1: Thông tin cán bộ */}
          <div
            className={
              editTab === 'info'
                ? 'space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <Input
              label="Họ và tên *"
              error={editForm.formState.errors.full_name?.message}
              {...editForm.register('full_name')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Email"
                type="email"
                error={editForm.formState.errors.email?.message}
                {...editForm.register('email')}
              />
              <Input label="Điện thoại" {...editForm.register('phone')} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Phòng ban" {...editForm.register('department_id')}>
                <option value="">-- Chưa chọn --</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              <Input label="Chức vụ" {...editForm.register('position')} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                disabled={editing?.id === currentUser?.id}
                className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                {...editForm.register('is_active')}
              />
              Đang hoạt động
            </label>
          </div>

          {/* Tab 2: Vai trò */}
          <div
            className={
              editTab === 'roles'
                ? 'space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <p className="text-xs text-slate-500">
              Chọn một hoặc nhiều vai trò để cấp quyền chức năng cho tài khoản.
            </p>
            {roles.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Chưa có vai trò nào.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {roles.map((r) => (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition-colors hover:border-primary-300 hover:bg-primary-50/30"
                  >
                    <input
                      type="checkbox"
                      value={r.id}
                      className="mt-0.5 size-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                      {...editForm.register('role_ids')}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{r.name}</p>
                      {r.description ? (
                        <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>
                      ) : null}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Tab 3: Đơn vị quản lý */}
          <div
            className={
              editTab === 'areas'
                ? 'space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs'
                : 'hidden'
            }
          >
            <p className="text-xs text-slate-500">
              Chọn một hoặc nhiều đơn vị địa bàn quản lý. Chọn đơn vị cấp trên sẽ tự động quản lý
              toàn bộ đơn vị cấp dưới. Tài khoản vai trò Quản trị hệ thống mặc định quản lý toàn hệ
              thống.
            </p>
            <Input
              placeholder="Tìm nhanh theo tên hoặc mã đơn vị..."
              value={areaSearch}
              onChange={(e) => setAreaSearch(e.target.value)}
              onClear={() => setAreaSearch('')}
            />
            {hamletTree.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                Chưa có đơn vị địa bàn nào.
              </p>
            ) : (
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                {hamletTree.map(({ hamlet: h, depth }) => {
                  const meta = getAreaLevelMeta(h.level)
                  const q = areaSearch.trim().toLowerCase()
                  const matches =
                    !q || h.name.toLowerCase().includes(q) || h.code.toLowerCase().includes(q)
                  return (
                    <label
                      key={h.id}
                      style={{ paddingLeft: `${depth * 18}px` }}
                      className={
                        matches
                          ? 'flex cursor-pointer items-center gap-2 rounded py-1 text-sm text-slate-700 hover:bg-white/80'
                          : 'hidden'
                      }
                    >
                      <input
                        type="checkbox"
                        value={h.id}
                        className="size-4 shrink-0 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                        {...editForm.register('managed_hamlet_ids')}
                      />
                      <span className="font-medium text-slate-800">{h.name}</span>
                      <Badge color={meta.tone}>Cấp {h.level}</Badge>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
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
