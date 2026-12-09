import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import {
  BulkDeleteBar,
  RowCheckbox,
  SelectAllCheckbox,
} from '../../../components/ui/BulkDeleteBar'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { ApiError } from '../../../lib/apiClient'
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import {
  useCreateRole,
  useDeleteRole,
  usePermissions,
  useRoles,
  useUpdateRole,
} from '../api'
import {
  createRoleSchema,
  updateRoleSchema,
  type CreateRoleFormValues,
  type UpdateRoleFormValues,
} from '../schemas'
import type { Permission, Role } from '../types'

const RESOURCE_LABELS: Record<string, string> = {
  areas: 'Đơn vị hành chính',
  ethnicities: 'Dân tộc',
  religions: 'Tôn giáo',
  schools: 'Trường học',
  school_levels: 'Cấp học',
  school_types: 'Loại hình trường',
  residents: 'Nhân khẩu',
  households: 'Hộ gia đình',
  population_changes: 'Biến động dân cư',
  civil_registrations: 'Đăng ký hộ tịch',
  welfare_types: 'Diện an sinh xã hội',
  relationship_types: 'Quan hệ với chủ hộ',
  residences: 'Cư trú',
  users: 'Người dùng',
  roles: 'Vai trò & Phân quyền',
  audit_logs: 'Nhật ký hệ thống',
  settings: 'Cấu hình giao diện',
}

const SPECIAL_ACTION_LABELS: Record<string, string> = {
  reset_password: 'Đặt lại mật khẩu',
}

const STANDARD_ACTIONS = ['read', 'create', 'update', 'delete'] as const

const SIDEBAR_PERMISSION_SECTIONS: Array<{
  id: string
  title: string
  resources: string[]
}> = [
  {
    id: 'catalogs',
    title: 'Danh mục chung',
    resources: ['areas', 'ethnicities', 'religions', 'schools', 'school_levels', 'school_types', 'welfare_types', 'relationship_types'],
  },
  {
    id: 'population',
    title: 'Cư dân – Hộ gia đình',
    resources: ['residents', 'households', 'residences', 'population_changes'],
  },
  {
    id: 'civil-status',
    title: 'Tư pháp – Hộ tịch',
    resources: ['civil_registrations'],
  },
  {
    id: 'admin',
    title: 'Quản trị hệ thống',
    resources: ['users', 'roles', 'audit_logs', 'settings'],
  },
]

const ACTION_ORDER = ['read', 'create', 'update', 'reset_password', 'delete']

function sortPermissionsByAction(items: Permission[]): Permission[] {
  return [...items].sort((a, b) => {
    const ia = ACTION_ORDER.indexOf(a.action)
    const ib = ACTION_ORDER.indexOf(b.action)
    const ra = ia === -1 ? 99 : ia
    const rb = ib === -1 ? 99 : ib
    if (ra !== rb) return ra - rb
    return a.code.localeCompare(b.code)
  })
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

function groupPermissionsBySection(permissions: Permission[]): Array<{
  id: string
  title: string
  allItems: Permission[]
  groups: Array<{
    resource: string
    label: string
    items: Permission[]
  }>
}> {
  const byResource = new Map<string, Permission[]>()
  for (const p of permissions) {
    const list = byResource.get(p.resource) ?? []
    list.push(p)
    byResource.set(p.resource, list)
  }

  const assigned = new Set<string>()
  const sections = SIDEBAR_PERMISSION_SECTIONS.map((sec) => {
    const groups = sec.resources
      .filter((r) => byResource.has(r))
      .map((resource) => {
        assigned.add(resource)
        return {
          resource,
          label: RESOURCE_LABELS[resource] ?? resource,
          items: sortPermissionsByAction(byResource.get(resource) ?? []),
        }
      })
    return {
      id: sec.id,
      title: sec.title,
      allItems: groups.flatMap((g) => g.items),
      groups,
    }
  }).filter((s) => s.groups.length > 0)

  const leftoverResources = Array.from(byResource.keys()).filter((r) => !assigned.has(r))
  if (leftoverResources.length > 0) {
    const groups = leftoverResources.map((resource) => ({
      resource,
      label: RESOURCE_LABELS[resource] ?? resource,
      items: sortPermissionsByAction(byResource.get(resource) ?? []),
    }))
    sections.push({
      id: 'other',
      title: 'Khác',
      allItems: groups.flatMap((g) => g.items),
      groups,
    })
  }

  return sections
}

export function RoleTab() {
  const canCreate = useAuthStore((s) => s.hasPermission('roles:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('roles:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('roles:delete'))
  const { data: roles = [], isPending: rolesPending, error: rolesError } = useRoles(true)
  const { data: permissions = [], isPending: permsPending } = usePermissions(true)

  const createMutation = useCreateRole()
  const updateMutation = useUpdateRole()
  const deleteMutation = useDeleteRole()

  const selectableIds = useMemo(
    () => roles.filter((r) => r.code !== 'superAdmin').map((r) => r.id),
    [roles],
  )
  const selection = useBulkSelection(selectableIds)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    setBulkDeleting(true)
    try {
      await runBulkDelete(
        selection.selectedIds,
        (id) => deleteMutation.mutateAsync(id),
        'vai trò',
      )
      selection.clear()
    } finally {
      setBulkDeleting(false)
    }
  }

  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null)
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [selectedPermIds, setSelectedPermIds] = useState<string[]>([])
  const [sectionTab, setSectionTab] = useState<string>('all')
  const [permSearch, setPermSearch] = useState('')

  const createForm = useForm<CreateRoleFormValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { code: '', name: '', description: '' },
  })

  const updateForm = useForm<UpdateRoleFormValues>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: { name: '', description: '' },
  })

  const permissionSections = useMemo(() => groupPermissionsBySection(permissions), [permissions])

  const selectedPermSet = useMemo(() => new Set(selectedPermIds), [selectedPermIds])

  const filteredSections = useMemo(() => {
    const q = normalizeVietnamese(permSearch.trim())
    return permissionSections
      .filter((sec) => sectionTab === 'all' || sec.id === sectionTab)
      .map((sec) => {
        if (!q) return sec
        const groups = sec.groups.filter((g) => {
          if (normalizeVietnamese(g.label).includes(q)) return true
          if (normalizeVietnamese(g.resource).includes(q)) return true
          return g.items.some(
            (p) =>
              normalizeVietnamese(p.code).includes(q) ||
              normalizeVietnamese(p.description ?? '').includes(q),
          )
        })
        return {
          ...sec,
          groups,
          allItems: groups.flatMap((g) => g.items),
        }
      })
      .filter((sec) => sec.groups.length > 0)
  }, [permissionSections, sectionTab, permSearch])

  const openCreateModal = () => {
    setSelectedRole(null)
    setSelectedPermIds([])
    setSectionTab('all')
    setPermSearch('')
    createForm.reset({ code: '', name: '', description: '' })
    setModalMode('create')
  }

  const openRoleModal = (role: Role, mode: 'edit' | 'view') => {
    setSelectedRole(role)
    setSelectedPermIds(role.permissions.map((p) => p.id))
    setSectionTab('all')
    setPermSearch('')
    updateForm.reset({
      name: role.name,
      description: role.description ?? '',
    })
    setModalMode(mode)
  }

  const closeModal = () => {
    setModalMode(null)
    setSelectedRole(null)
  }

  const togglePermission = (perm: Permission, groupItems: Permission[]) => {
    if (modalMode === 'view') return
    const readPerm = groupItems.find((p) => p.action === 'read')
    const isDependentAction = Boolean(readPerm) && perm.action !== 'read'

    setSelectedPermIds((prev) => {
      const isChecked = prev.includes(perm.id)
      if (isChecked) {
        if (perm.action === 'read') {
          const groupIds = new Set(groupItems.map((p) => p.id))
          return prev.filter((id) => !groupIds.has(id))
        }
        return prev.filter((id) => id !== perm.id)
      }
      if (isDependentAction && readPerm && !prev.includes(readPerm.id)) {
        return prev
      }
      return [...prev, perm.id]
    })
  }

  const toggleGroup = (items: Permission[]) => {
    if (modalMode === 'view') return
    const itemIds = items.map((p) => p.id)
    const allChecked = itemIds.every((id) => selectedPermSet.has(id))
    if (allChecked) {
      setSelectedPermIds((prev) => prev.filter((id) => !itemIds.includes(id)))
    } else {
      setSelectedPermIds((prev) => Array.from(new Set([...prev, ...itemIds])))
    }
  }

  const selectReadOnlyForItems = (items: Permission[]) => {
    if (modalMode === 'view') return
    const scopeIds = new Set(items.map((p) => p.id))
    const readIds = items.filter((p) => p.action === 'read').map((p) => p.id)
    setSelectedPermIds((prev) => {
      const outside = prev.filter((id) => !scopeIds.has(id))
      return Array.from(new Set([...outside, ...readIds]))
    })
  }

  const toggleAllPermissions = () => {
    if (modalMode === 'view') return
    if (selectedPermIds.length === permissions.length) {
      setSelectedPermIds([])
    } else {
      setSelectedPermIds(permissions.map((p) => p.id))
    }
  }

  const handleCreateSubmit = (values: CreateRoleFormValues) => {
    createMutation.mutate(
      {
        code: values.code,
        name: values.name,
        description: values.description,
        permission_ids: selectedPermIds,
      },
      {
        onSuccess: () => {
          toast.success(`Đã tạo vai trò "${values.name}" thành công.`)
          closeModal()
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : 'Tạo vai trò thất bại.')
        },
      },
    )
  }

  const handleUpdateSubmit = (values: UpdateRoleFormValues) => {
    if (!selectedRole) return
    updateMutation.mutate(
      {
        id: selectedRole.id,
        values: {
          name: values.name,
          description: values.description,
          permission_ids: selectedPermIds,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            `Đã cập nhật phân quyền vai trò "${values.name}". Thay đổi đã được đồng bộ tự động tới các phiên đang hoạt động.`,
            4000,
          )
          closeModal()
        },
        onError: (err) => {
          toast.error(err instanceof ApiError ? err.message : 'Cập nhật phân quyền thất bại.')
        },
      },
    )
  }

  const handleDeleteRole = (role: Role) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xoá vai trò "${role.name}" (${role.code})? Các tài khoản đang được gán vai trò này sẽ mất các quyền của vai trò.`,
      )
    ) {
      return
    }
    deleteMutation.mutate(role.id, {
      onSuccess: () => {
        toast.success(`Đã xoá vai trò "${role.name}".`)
      },
      onError: (err) => {
        toast.error(err instanceof ApiError ? err.message : 'Xoá vai trò thất bại.')
      },
    })
  }

  const isReadOnly = modalMode === 'view'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Quản lý các vai trò và bật/tắt quyền truy cập theo từng phân hệ. Vai trò{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">superAdmin</code> luôn giữ
          toàn quyền hệ thống.
        </p>
        {canCreate ? (
          <Button type="button" onClick={openCreateModal} className="shrink-0 whitespace-nowrap">
            + Thêm mới
          </Button>
        ) : null}
      </div>

      {rolesError ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Không thể tải danh sách vai trò.
        </div>
      ) : null}

      {canDelete ? (
        <BulkDeleteBar
          count={selection.selectedIds.length}
          deleting={bulkDeleting}
          onClear={selection.clear}
          onDelete={() => void handleBulkDelete()}
        />
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-[15px]">
          <thead className="bg-primary-50/40 text-left text-[13px] font-semibold tracking-wider text-primary-700 uppercase">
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
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Loại</th>
              <th className="px-4 py-3">Quyền được cấp</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rolesPending ? (
              <tr>
                <td colSpan={canDelete ? 6 : 5} className="px-4 py-8 text-center text-slate-500">
                  Đang tải danh sách vai trò...
                </td>
              </tr>
            ) : roles.length === 0 ? (
              <tr>
                <td colSpan={canDelete ? 6 : 5} className="px-4 py-8 text-center text-slate-500">
                  Chưa có vai trò nào.
                </td>
              </tr>
            ) : (
              roles.map((role) => {
                const isAdminRole = role.code === 'superAdmin'
                const canEditThisRole = canUpdate && !isAdminRole
                const canDeleteThisRole = canDelete && !isAdminRole

                return (
                  <tr
                    key={role.id}
                    className={
                      selection.selectedSet.has(role.id)
                        ? 'bg-primary-50/40'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    {canDelete ? (
                      <td className="px-4 py-3 text-center">
                        <RowCheckbox
                          checked={selection.selectedSet.has(role.id)}
                          disabled={isAdminRole}
                          label={`Chọn vai trò ${role.name}`}
                          onChange={() => selection.toggleOne(role.id)}
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{role.name}</p>
                      {role.description ? (
                        <p className="mt-0.5 text-[13px] text-slate-500">{role.description}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-2 py-0.5 text-[13px] text-slate-700">
                        {role.code}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={role.is_system ? 'indigo' : 'emerald'} dot>
                        {role.is_system ? 'Hệ thống' : 'Tuỳ biến'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-800">
                          {role.permissions.length}
                          {permissions.length > 0 ? ` / ${permissions.length}` : ''} quyền
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canEditThisRole ? (
                          <ActionIconButton
                            icon="shield"
                            label="Phân quyền / Sửa vai trò"
                            onClick={() => openRoleModal(role, 'edit')}
                          />
                        ) : (
                          <ActionIconButton
                            icon="view"
                            label="Xem chi tiết quyền"
                            onClick={() => openRoleModal(role, 'view')}
                          />
                        )}
                        {canDeleteThisRole ? (
                          <ActionIconButton
                            icon="delete"
                            label="Xoá vai trò"
                            disabled={deleteMutation.isPending}
                            onClick={() => handleDeleteRole(role)}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Near-fullscreen Create / Edit / View Role Modal */}
      <Modal
        open={modalMode !== null}
        onClose={closeModal}
        title={
          modalMode === 'create'
            ? 'Thêm vai trò mới'
            : modalMode === 'edit'
              ? `Phân quyền vai trò: ${selectedRole?.name ?? ''}`
              : `Chi tiết quyền: ${selectedRole?.name ?? ''}`
        }
        maxWidthClass="max-w-[95vw] xl:max-w-[1380px]"
        fullHeight
      >
        <form
          onSubmit={
            modalMode === 'create'
              ? createForm.handleSubmit(handleCreateSubmit)
              : updateForm.handleSubmit(handleUpdateSubmit)
          }
          className="flex h-full min-h-0 flex-col"
          noValidate
        >
          {/* Compact Top Section: Role info + Toolbar */}
          <div className="shrink-0 space-y-3 border-b border-slate-200 bg-white px-5 py-3.5">
            {selectedRole?.code === 'superAdmin' ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                Vai trò <strong>Quản trị tổng (superAdmin)</strong> luôn giữ toàn quyền hệ thống và
                không thể chỉnh sửa hoặc xoá.
              </div>
            ) : null}

            {/* Role fields in 1 horizontal row on desktop */}
            {modalMode === 'create' ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Input
                    label="Mã vai trò *"
                    placeholder="vd: van_thu, tu_phap"
                    error={createForm.formState.errors.code?.message}
                    {...createForm.register('code')}
                  />
                </div>
                <div className="md:col-span-4">
                  <Input
                    label="Tên vai trò *"
                    placeholder="vd: Công chức Tư pháp - Hộ tịch"
                    error={createForm.formState.errors.name?.message}
                    {...createForm.register('name')}
                  />
                </div>
                <div className="md:col-span-5">
                  <Input
                    label="Mô tả"
                    placeholder="Phạm vi phụ trách của vai trò"
                    error={createForm.formState.errors.description?.message}
                    {...createForm.register('description')}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <Input label="Mã vai trò" value={selectedRole?.code ?? ''} disabled />
                </div>
                <div className="md:col-span-4">
                  <Input
                    label="Tên vai trò *"
                    disabled={isReadOnly}
                    error={updateForm.formState.errors.name?.message}
                    {...updateForm.register('name')}
                  />
                </div>
                <div className="md:col-span-5">
                  <Input
                    label="Mô tả"
                    disabled={isReadOnly}
                    error={updateForm.formState.errors.description?.message}
                    {...updateForm.register('description')}
                  />
                </div>
              </div>
            )}

            {/* Section filter tabs + search + bulk actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSectionTab('all')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sectionTab === 'all'
                      ? 'bg-primary-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>Tất cả</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                      sectionTab === 'all'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {selectedPermIds.length}/{permissions.length}
                  </span>
                </button>

                {permissionSections.map((sec) => {
                  const secCount = sec.allItems.filter((p) => selectedPermSet.has(p.id)).length
                  const active = sectionTab === sec.id
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSectionTab(sec.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary-600 text-white shadow-2xs'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span>{sec.title}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                          active
                            ? 'bg-white/20 text-white'
                            : secCount > 0
                              ? 'bg-primary-100 text-primary-700'
                              : 'bg-slate-200/80 text-slate-600'
                        }`}
                      >
                        {secCount}/{sec.allItems.length}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="w-52">
                  <Input
                    placeholder="Tìm chức năng, quyền..."
                    value={permSearch}
                    onChange={(e) => setPermSearch(e.target.value)}
                  />
                </div>
                {!isReadOnly && permissions.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => selectReadOnlyForItems(permissions)}
                      className="cursor-pointer rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                    >
                      Chỉ chọn quyền Xem
                    </button>
                    <button
                      type="button"
                      onClick={toggleAllPermissions}
                      className="cursor-pointer rounded-lg border border-primary-200 bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100"
                    >
                      {selectedPermIds.length === permissions.length
                        ? 'Bỏ chọn tất cả'
                        : 'Chọn tất cả'}
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Scrollable Permission Matrix Body */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {permsPending ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Đang tải danh sách quyền...
              </div>
            ) : filteredSections.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Không tìm thấy chức năng hoặc quyền nào khớp với từ khoá "{permSearch}".
              </div>
            ) : (
              filteredSections.map((section) => {
                const secSelectedCount = section.allItems.filter((p) =>
                  selectedPermSet.has(p.id),
                ).length
                const allSectionChecked =
                  section.allItems.length > 0 && secSelectedCount === section.allItems.length

                return (
                  <div
                    key={section.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                  >
                    {/* Section header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="h-4 w-1 rounded-full bg-primary-600" />
                        <h5 className="text-xs font-bold tracking-wider text-primary-800 uppercase">
                          {section.title}
                        </h5>
                        <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700">
                          {secSelectedCount}/{section.allItems.length} quyền
                        </span>
                      </div>

                      {!isReadOnly ? (
                        <div className="flex items-center gap-3 text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => selectReadOnlyForItems(section.allItems)}
                            className="cursor-pointer text-sky-700 hover:underline"
                          >
                            Chỉ xem phân hệ
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => toggleGroup(section.allItems)}
                            className="cursor-pointer text-primary-600 hover:underline"
                          >
                            {allSectionChecked ? 'Bỏ cả phân hệ' : 'Chọn cả phân hệ'}
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {/* Matrix table */}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-primary-50/40 text-[12px] font-semibold tracking-wider text-primary-700 uppercase">
                            <th className="w-[30%] px-4 py-2.5 text-left">Chức năng</th>
                            <th className="w-[10%] px-2 py-2.5 text-center">Xem</th>
                            <th className="w-[10%] px-2 py-2.5 text-center">Thêm</th>
                            <th className="w-[10%] px-2 py-2.5 text-center">Sửa</th>
                            <th className="w-[10%] px-2 py-2.5 text-center">Xoá</th>
                            <th className="w-[20%] px-3 py-2.5 text-left">Quyền đặc thù</th>
                            <th className="w-[10%] px-3 py-2.5 text-right">Cả dòng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {section.groups.map((group) => {
                            const readPerm = group.items.find((p) => p.action === 'read')
                            const hasReadPerm = !readPerm || selectedPermSet.has(readPerm.id)
                            const permByAction = new Map(group.items.map((p) => [p.action, p]))
                            const specialPerms = group.items.filter(
                              (p) =>
                                !STANDARD_ACTIONS.includes(
                                  p.action as (typeof STANDARD_ACTIONS)[number],
                                ),
                            )
                            const groupSelectedCount = group.items.filter((p) =>
                              selectedPermSet.has(p.id),
                            ).length
                            const allGroupChecked =
                              group.items.length > 0 && groupSelectedCount === group.items.length

                            return (
                              <tr
                                key={group.resource}
                                className="transition-colors hover:bg-slate-50/80"
                              >
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-slate-800">
                                      {group.label}
                                    </span>
                                    <span
                                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                                        groupSelectedCount > 0
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-slate-100 text-slate-400'
                                      }`}
                                    >
                                      {groupSelectedCount}/{group.items.length}
                                    </span>
                                  </div>
                                </td>

                                {STANDARD_ACTIONS.map((action) => {
                                  const perm = permByAction.get(action)
                                  if (!perm) {
                                    return (
                                      <td
                                        key={action}
                                        className="px-2 py-2.5 text-center text-slate-300 select-none"
                                      >
                                        —
                                      </td>
                                    )
                                  }

                                  const checked = selectedPermSet.has(perm.id)
                                  const lockedByRead =
                                    Boolean(readPerm) && action !== 'read' && !hasReadPerm
                                  const disabled = isReadOnly || lockedByRead

                                  return (
                                    <td key={action} className="px-2 py-2.5 text-center">
                                      <label
                                        title={
                                          !isReadOnly && lockedByRead
                                            ? 'Cần cấp quyền Xem trước khi chọn quyền này'
                                            : perm.description || perm.code
                                        }
                                        className={`inline-flex size-8 items-center justify-center rounded-lg transition-colors ${
                                          disabled
                                            ? lockedByRead && !isReadOnly
                                              ? 'cursor-not-allowed opacity-40'
                                              : 'cursor-default'
                                            : 'cursor-pointer hover:bg-primary-50'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          aria-label={perm.description || perm.code}
                                          checked={checked}
                                          disabled={disabled}
                                          onChange={() => togglePermission(perm, group.items)}
                                          className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:cursor-not-allowed"
                                        />
                                      </label>
                                    </td>
                                  )
                                })}

                                <td className="px-3 py-2.5">
                                  {specialPerms.length === 0 ? (
                                    <span className="text-slate-300 select-none">—</span>
                                  ) : (
                                    <div className="flex flex-wrap gap-2">
                                      {specialPerms.map((perm) => {
                                        const checked = selectedPermSet.has(perm.id)
                                        const lockedByRead = Boolean(readPerm) && !hasReadPerm
                                        const disabled = isReadOnly || lockedByRead
                                        return (
                                          <label
                                            key={perm.id}
                                            title={
                                              !isReadOnly && lockedByRead
                                                ? 'Cần cấp quyền Xem trước khi chọn quyền này'
                                                : perm.description || perm.code
                                            }
                                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                                              checked
                                                ? 'border-primary-200 bg-primary-50 text-primary-800'
                                                : 'border-slate-200 bg-white text-slate-700'
                                            } ${
                                              disabled
                                                ? lockedByRead && !isReadOnly
                                                  ? 'cursor-not-allowed opacity-45'
                                                  : 'cursor-default'
                                                : 'cursor-pointer hover:bg-slate-50'
                                            }`}
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              disabled={disabled}
                                              onChange={() => togglePermission(perm, group.items)}
                                              className="size-3.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:cursor-not-allowed"
                                            />
                                            <span>
                                              {SPECIAL_ACTION_LABELS[perm.action] ??
                                                perm.description ??
                                                perm.action}
                                            </span>
                                          </label>
                                        )
                                      })}
                                    </div>
                                  )}
                                </td>

                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  {!isReadOnly ? (
                                    <button
                                      type="button"
                                      onClick={() => toggleGroup(group.items)}
                                      className={`cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                                        allGroupChecked
                                          ? 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                                          : 'text-primary-600 hover:bg-primary-50'
                                      }`}
                                    >
                                      {allGroupChecked ? 'Bỏ hết' : 'Chọn hết'}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">
                                      {allGroupChecked ? 'Đủ quyền' : ''}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Sticky Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">
                Đang chọn {selectedPermIds.length} / {permissions.length} quyền
              </span>
              {!isReadOnly ? (
                <>
                  <span className="text-slate-300">•</span>
                  <span>
                    Quyền <strong>Thêm / Sửa / Xoá</strong> chỉ mở khi đã chọn quyền{' '}
                    <strong>Xem</strong> cùng dòng.
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={closeModal}>
                {isReadOnly ? 'Đóng' : 'Huỷ'}
              </Button>
              {!isReadOnly ? (
                <Button
                  type="submit"
                  loading={createMutation.isPending || updateMutation.isPending}
                >
                  {modalMode === 'create' ? 'Tạo vai trò' : 'Lưu phân quyền'}
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
