import { useMemo, useState, type FormEvent } from 'react'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { selectIsSuperAdmin, useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useDeleteRelationshipType, useRelationshipTypes, useSaveRelationshipType } from '../api'
import {
  Checkbox,
  FormActions,
  ListToolbar,
  NoPermission,
  PageHeader,
  StateRow,
  tableCardClass,
  theadClass,
  thClass,
} from '../components/common'
import { SYSTEM_RELATIONSHIP_CODES, type RelationshipType } from '../types'

function normalizeVN(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

const isSystem = (r: RelationshipType) => SYSTEM_RELATIONSHIP_CODES.includes(r.code)

/** Danh mục quan hệ với chủ hộ (vợ/chồng, con, cha/mẹ...), dùng khi thêm thành viên vào hộ. */
export function RelationshipTypePage() {
  const canRead = useAuthStore((s) => s.hasPermission('relationship_types:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('relationship_types:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('relationship_types:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('relationship_types:delete'))

  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<RelationshipType | null>(null)

  const { data = [], isPending, isError } = useRelationshipTypes(isAdmin)
  const remove = useDeleteRelationshipType()

  const rows = useMemo(() => {
    const q = normalizeVN(search)
    return data
      .filter((r) => (status === 'active' ? r.is_active : status === 'inactive' ? !r.is_active : true))
      .filter((r) => !q || normalizeVN(r.name).includes(q) || r.code.includes(q))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name, 'vi'))
  }, [data, search, status])

  if (!canRead) return <NoPermission module="Quan hệ với chủ hộ" />

  const onDelete = (r: RelationshipType) => {
    if (!window.confirm(`Xoá quan hệ "${r.name}"?`)) return
    remove.mutate(r.id, {
      onSuccess: () => toast.success('Đã xoá quan hệ.'),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quan hệ với chủ hộ"
        description="Danh mục quan hệ của thành viên với chủ hộ. Quan hệ hệ thống (Chủ hộ, Khác) chỉ được đổi tên; quan hệ đã được dùng chỉ có thể ngừng sử dụng."
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder="Tìm theo mã hoặc tên quan hệ..."
        onReset={() => {
          setSearch('')
          setStatus('')
        }}
        onCreate={
          canCreate
            ? () => {
                setEditing(null)
                setFormOpen(true)
              }
            : undefined
        }
        createLabel="+ Thêm quan hệ"
        extra={
          isAdmin ? <div className="w-44">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Mọi trạng thái</option>
              <option value="active">Đang sử dụng</option>
              <option value="inactive">Ngừng sử dụng</option>
            </Select>
          </div> : undefined
        }
      />

      <div className={tableCardClass}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className={theadClass}>
              <tr>
                <th className={`${thClass} w-20`}>Thứ tự</th>
                <th className={thClass}>Mã</th>
                <th className={thClass}>Tên quan hệ</th>
                {isAdmin ? <th className={thClass}>Trạng thái</th> : null}
                {canUpdate || canDelete ? <th className={`${thClass} text-right`}>Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={isAdmin ? 5 : 4}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={isAdmin ? 5 : 4} error>
                  Không tải được danh mục.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={isAdmin ? 5 : 4}>Không có quan hệ phù hợp.</StateRow>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500">{r.sort_order ?? 0}</td>
                    <td className="px-4 py-3 font-mono text-[13px] text-slate-600">{r.code}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {r.name}
                      {isSystem(r) ? (
                        <Badge color="slate" className="ml-2">
                          Hệ thống
                        </Badge>
                      ) : null}
                    </td>
                    {isAdmin ? (
                      <td className="px-4 py-3">
                        <Badge color={r.is_active ? 'emerald' : 'slate'} dot>
                          {r.is_active ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                        </Badge>
                      </td>
                    ) : null}
                    {canUpdate || canDelete ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa quan hệ"
                              onClick={() => {
                                setEditing(r)
                                setFormOpen(true)
                              }}
                            />
                          ) : null}
                          {canDelete && !isSystem(r) ? (
                            <ActionIconButton icon="delete" label="Xoá quan hệ" onClick={() => onDelete(r)} />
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
      </div>

      <Modal open={formOpen} title={editing ? 'Cập nhật quan hệ' : 'Thêm quan hệ'} onClose={() => setFormOpen(false)}>
        {formOpen ? (
          <RelationshipTypeForm
            key={editing?.id ?? 'new'}
            editing={editing}
            nextOrder={Math.max(0, ...data.filter((r) => r.code !== 'other').map((r) => r.sort_order ?? 0)) + 1}
            onClose={() => setFormOpen(false)}
          />
        ) : null}
      </Modal>
    </div>
  )
}

function RelationshipTypeForm({
  editing,
  nextOrder,
  onClose,
}: {
  editing: RelationshipType | null
  nextOrder: number
  onClose: () => void
}) {
  const save = useSaveRelationshipType()
  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const locked = editing ? isSystem(editing) : false
  const [code, setCode] = useState(editing?.code ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  const [order, setOrder] = useState(String(editing?.sort_order ?? nextOrder))
  const [active, setActive] = useState(editing?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!code.trim()) found.code = 'Vui lòng nhập mã'
    else if (!/^[a-z0-9_]+$/.test(code.trim())) found.code = 'Mã chỉ gồm chữ thường không dấu, số và dấu _'
    if (!name.trim()) found.name = 'Vui lòng nhập tên quan hệ'
    if (!/^\d+$/.test(order)) found.order = 'Thứ tự phải là số nguyên không âm'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        id: editing?.id,
        body: { code: code.trim(), name: name.trim(), sort_order: Number(order), is_active: active },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật quan hệ.' : 'Đã thêm quan hệ.')
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu thất bại'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Mã *"
            placeholder="VD: son_in_law"
            value={code}
            error={errors.code}
            disabled={locked}
            onChange={(e) => setCode(e.target.value.toLowerCase())}
          />
        </div>
        <Input label="Thứ tự" inputMode="numeric" value={order} error={errors.order} onChange={(e) => setOrder(e.target.value)} />
      </div>
      <Input
        label="Tên quan hệ *"
        placeholder="VD: Con rể"
        value={name}
        error={errors.name}
        onChange={(e) => setName(e.target.value)}
      />
      {!isAdmin ? null : locked ? (
        <p className="text-[13px] text-slate-500">Quan hệ hệ thống: chỉ được đổi tên và thứ tự.</p>
      ) : (
        <Checkbox label="Đang sử dụng" checked={active} onChange={setActive} />
      )}
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Thêm quan hệ'} loading={save.isPending} />
    </form>
  )
}
