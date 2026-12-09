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
import { runBulkDelete, useBulkSelection } from '../../../lib/bulkDelete'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { ApiError } from '../../../lib/apiClient'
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
  areas: 'Đơn vị địa bàn',
  ethnicities: 'Dân tộc',
  religions: 'Tôn giáo',
  schools: 'Trường học',
  school_levels: 'Cấp học',
  school_types: 'Loại hình trường',
  residents: 'Nhân khẩu',
  households: 'Hộ gia đình',
  population_changes: 'Khai sinh/tử',
  residences: 'Cư trú',
  users: 'Người dùng',
  roles: 'Vai trò & Phân quyền',
  audit_logs: 'Nhật ký hệ thống',
  settings: 'Cấu hình giao diện',
}

const SIDEBAR_PERMISSION_SECTIONS: Array<{
  id: string
  title: string
  resources: string[]
}> = [
  {
    id: 'catalogs',
    title: 'Danh mục chung',
    resources: ['areas', 'ethnicities', 'religions', 'schools', 'school_levels', 'school_types'],
  },
  {
    id: 'population',
    title: 'Tư pháp, Hộ tịch',
    resources: ['residents', 'households', 'population_changes', 'residences'],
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
    () => roles.filter((r) => !r.is_system).map((r) => r.id),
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

  const createForm = useForm<CreateRoleFormValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { code: '', name: '', description: '' },
  })

  const updateForm = useForm<UpdateRoleFormValues>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: { name: '', description: '' },
  })

  const permissionSections = groupPermissionsBySection(permissions)

  const openCreateModal = () => {
    setSelectedRole(null)
    setSelectedPermIds([])
    createForm.reset({ code: '', name: '', description: '' })
    setModalMode('create')
  }

  const openRoleModal = (role: Role, mode: 'edit' | 'view') => {
    setSelectedRole(role)
    setSelectedPermIds(role.permissions.map((p) => p.id))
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
        // Unchecking "read" automatically clears all dependent actions in the same group
        if (perm.action === 'read') {
          const groupIds = new Set(groupItems.map((p) => p.id))
          return prev.filter((id) => !groupIds.has(id))
        }
        return prev.filter((id) => id !== perm.id)
      }
      // Block checking dependent actions unless "read" is already granted
      if (isDependentAction && readPerm && !prev.includes(readPerm.id)) {
        return prev
      }
      return [...prev, perm.id]
    })
  }

  const toggleGroup = (items: Permission[]) => {
    if (modalMode === 'view') return
    const itemIds = items.map((p) => p.id)
    const allChecked = itemIds.every((id) => selectedPermIds.includes(id))
    if (allChecked) {
      setSelectedPermIds((prev) => prev.filter((id) => !itemIds.includes(id)))
    } else {
      setSelectedPermIds((prev) => Array.from(new Set([...prev, ...itemIds])))
    }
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
    if (!window.confirm(`Bạn có chắc chắn muốn xoá vai trò "${role.name}" (${role.code})?`)) {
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
          <thead className="bg-slate-50 text-left text-[13px] font-semibold tracking-wider text-slate-600 uppercase">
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
                const canDeleteThisRole = canDelete && !role.is_system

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
                          disabled={role.is_system}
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

      {/* Create / Edit / View Role Modal */}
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
        maxWidthClass="max-w-3xl"
      >
        {selectedRole?.code === 'superAdmin' ? (
          <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Vai trò <strong>Quản trị tổng (superAdmin)</strong> được bảo vệ để tránh mất quyền quản
            trị và không thể chỉnh sửa hoặc xoá.
          </div>
        ) : null}

        <form
          onSubmit={
            modalMode === 'create'
              ? createForm.handleSubmit(handleCreateSubmit)
              : updateForm.handleSubmit(handleUpdateSubmit)
          }
          className="space-y-5"
          noValidate
        >
          {modalMode === 'create' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Mã vai trò *"
                placeholder="vd: van_thu, tu_phap"
                error={createForm.formState.errors.code?.message}
                {...createForm.register('code')}
              />
              <Input
                label="Tên vai trò *"
                placeholder="vd: Công chức Tư pháp - Hộ tịch"
                error={createForm.formState.errors.name?.message}
                {...createForm.register('name')}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Mã vai trò" value={selectedRole?.code ?? ''} disabled />
              <Input
                label="Tên vai trò *"
                disabled={isReadOnly}
                error={updateForm.formState.errors.name?.message}
                {...updateForm.register('name')}
              />
            </div>
          )}

          {modalMode === 'create' ? (
            <Input
              label="Mô tả"
              placeholder="Mô tả ngắn phạm vi phụ trách của vai trò"
              error={createForm.formState.errors.description?.message}
              {...createForm.register('description')}
            />
          ) : (
            <Input
              label="Mô tả"
              disabled={isReadOnly}
              error={updateForm.formState.errors.description?.message}
              {...updateForm.register('description')}
            />
          )}

          {/* Permission Matrix */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Danh sách quyền ({selectedPermIds.length}/{permissions.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Chọn các quyền được phép thực hiện cho vai trò này.
                </p>
              </div>
              {!isReadOnly && permissions.length > 0 ? (
                <button
                  type="button"
                  onClick={toggleAllPermissions}
                  className="cursor-pointer text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline"
                >
                  {selectedPermIds.length === permissions.length
                    ? 'Bỏ chọn tất cả'
                    : 'Chọn tất cả'}
                </button>
              ) : null}
            </div>

            {permsPending ? (
              <p className="text-sm text-slate-500">Đang tải danh sách quyền...</p>
            ) : (
              <div className="max-h-96 space-y-4 overflow-y-auto pr-1">
                {permissionSections.map((section) => {
                  const allSectionChecked =
                    section.allItems.length > 0 &&
                    section.allItems.every((p) => selectedPermIds.includes(p.id))

                  return (
                    <div
                      key={section.id}
                      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                        <h5 className="text-xs font-bold tracking-wider text-primary-700 uppercase">
                          {section.title}
                        </h5>
                        {!isReadOnly ? (
                          <button
                            type="button"
                            onClick={() => toggleGroup(section.allItems)}
                            className="cursor-pointer text-xs font-medium text-primary-600 hover:underline"
                          >
                            {allSectionChecked ? 'Bỏ cả phân hệ' : 'Chọn cả phân hệ'}
                          </button>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {section.groups.map((group) => {
                          const allGroupChecked =
                            group.items.length > 0 &&
                            group.items.every((p) => selectedPermIds.includes(p.id))

                          return (
                            <div
                              key={group.resource}
                              className="rounded-lg border border-slate-200/80 bg-white p-3"
                            >
                              <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                                <span className="text-sm font-semibold text-slate-800">
                                  {group.label}
                                </span>
                                {!isReadOnly ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleGroup(group.items)}
                                    className="cursor-pointer text-xs font-medium text-primary-600 hover:underline"
                                  >
                                    {allGroupChecked ? 'Bỏ nhóm' : 'Chọn nhóm'}
                                  </button>
                                ) : null}
                              </div>
                              <div className="space-y-1.5">
                                {(() => {
                                  const readPerm = group.items.find((p) => p.action === 'read')
                                  const hasReadPerm =
                                    !readPerm || selectedPermIds.includes(readPerm.id)

                                  return group.items.map((perm) => {
                                    const checked = selectedPermIds.includes(perm.id)
                                    const isDependentAction =
                                      Boolean(readPerm) && perm.action !== 'read'
                                    const lockedByRead = isDependentAction && !hasReadPerm
                                    const disabled = isReadOnly || lockedByRead

                                    return (
                                      <label
                                        key={perm.id}
                                        title={
                                          !isReadOnly && lockedByRead
                                            ? 'Cần cấp quyền xem trước khi chọn quyền này'
                                            : undefined
                                        }
                                        className={`flex items-start gap-2 rounded px-1.5 py-0.5 text-sm transition-opacity ${
                                          isDependentAction
                                            ? 'ml-4 border-l-2 border-slate-200 pl-2.5'
                                            : ''
                                        } ${
                                          disabled
                                            ? lockedByRead && !isReadOnly
                                              ? 'cursor-not-allowed opacity-50'
                                              : 'cursor-default'
                                            : 'cursor-pointer hover:bg-slate-50'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          disabled={disabled}
                                          onChange={() => togglePermission(perm, group.items)}
                                          className="mt-1 rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:cursor-not-allowed"
                                        />
                                        <span className="min-w-0">
                                          <span className="block leading-snug font-medium text-slate-800">
                                            {perm.description || perm.code}
                                          </span>
                                          <code className="text-[11px] text-slate-400">
                                            {perm.code}
                                          </code>
                                        </span>
                                      </label>
                                    )
                                  })
                                })()}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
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
        </form>
      </Modal>
    </div>
  )
}
