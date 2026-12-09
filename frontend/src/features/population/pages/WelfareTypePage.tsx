import { useMemo, useState, type FormEvent } from 'react'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { selectIsSuperAdmin, useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useDeleteWelfareType, useSaveWelfareType, useWelfareTypes } from '../api'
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
import type { WelfareType } from '../types'

function normalizeVN(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

/** Danh mục diện an sinh xã hội (hộ nghèo, người có công, bảo trợ xã hội...). */
export function WelfareTypePage() {
  const canRead = useAuthStore((s) => s.hasPermission('welfare_types:read'))
  const canCreate = useAuthStore((s) => s.hasPermission('welfare_types:create'))
  const canUpdate = useAuthStore((s) => s.hasPermission('welfare_types:update'))
  const canDelete = useAuthStore((s) => s.hasPermission('welfare_types:delete'))

  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<WelfareType | null>(null)

  const { data = [], isPending, isError } = useWelfareTypes(isAdmin)
  const remove = useDeleteWelfareType()

  const rows = useMemo(() => {
    const q = normalizeVN(search)
    return data
      .filter((w) => (status === 'active' ? w.is_active : status === 'inactive' ? !w.is_active : true))
      .filter((w) => !q || normalizeVN(w.name).includes(q) || w.code.includes(q))
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'vi'))
  }, [data, search, status])

  if (!canRead) return <NoPermission module="Diện an sinh xã hội" />

  const onDelete = (w: WelfareType) => {
    if (!window.confirm(`Xoá diện an sinh "${w.name}"?`)) return
    remove.mutate(w.id, {
      onSuccess: () => toast.success('Đã xoá diện an sinh.'),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
    })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Diện an sinh xã hội"
        description="Danh mục các diện chính sách, bảo trợ xã hội dùng để ghi nhận cho từng nhân khẩu. Diện đã được sử dụng chỉ có thể ngừng sử dụng."
      />

      <ListToolbar
        search={search}
        onSearch={setSearch}
        placeholder="Tìm theo mã hoặc tên diện..."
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
        createLabel="+ Thêm diện"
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
                <th className={thClass}>Tên diện</th>
                <th className={thClass}>Ghi mức độ</th>
                {isAdmin ? <th className={thClass}>Trạng thái</th> : null}
                {canUpdate || canDelete ? <th className={`${thClass} text-right`}>Thao tác</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <StateRow colSpan={isAdmin ? 6 : 5}>Đang tải dữ liệu...</StateRow>
              ) : isError ? (
                <StateRow colSpan={isAdmin ? 6 : 5} error>
                  Không tải được danh mục.
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow colSpan={isAdmin ? 6 : 5}>Không có diện an sinh phù hợp.</StateRow>
              ) : (
                rows.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-500">{w.sort_order}</td>
                    <td className="px-4 py-3 font-mono text-[13px] text-slate-600">{w.code}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{w.name}</td>
                    <td className="px-4 py-3 text-slate-700">{w.has_level ? 'Có' : '—'}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3">
                        <Badge color={w.is_active ? 'emerald' : 'slate'} dot>
                          {w.is_active ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                        </Badge>
                      </td>
                    ) : null}
                    {canUpdate || canDelete ? (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate ? (
                            <ActionIconButton
                              icon="edit"
                              label="Sửa diện"
                              onClick={() => {
                                setEditing(w)
                                setFormOpen(true)
                              }}
                            />
                          ) : null}
                          {canDelete ? <ActionIconButton icon="delete" label="Xoá diện" onClick={() => onDelete(w)} /> : null}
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

      <Modal open={formOpen} title={editing ? 'Cập nhật diện an sinh' : 'Thêm diện an sinh'} onClose={() => setFormOpen(false)}>
        {formOpen ? (
          <WelfareTypeForm
            key={editing?.id ?? 'new'}
            editing={editing}
            nextOrder={Math.max(0, ...data.map((w) => w.sort_order)) + 1}
            onClose={() => setFormOpen(false)}
          />
        ) : null}
      </Modal>
    </div>
  )
}

function WelfareTypeForm({
  editing,
  nextOrder,
  onClose,
}: {
  editing: WelfareType | null
  nextOrder: number
  onClose: () => void
}) {
  const save = useSaveWelfareType()
  const isAdmin = useAuthStore(selectIsSuperAdmin)
  const [code, setCode] = useState(editing?.code ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  const [order, setOrder] = useState(String(editing?.sort_order ?? nextOrder))
  const [hasLevel, setHasLevel] = useState(editing?.has_level ?? false)
  const [active, setActive] = useState(editing?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!code.trim()) found.code = 'Vui lòng nhập mã'
    else if (!/^[a-z0-9_]+$/.test(code.trim())) found.code = 'Mã chỉ gồm chữ thường không dấu, số và dấu _'
    if (!name.trim()) found.name = 'Vui lòng nhập tên diện'
    if (!/^\d+$/.test(order)) found.order = 'Thứ tự phải là số nguyên không âm'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        id: editing?.id,
        body: { code: code.trim(), name: name.trim(), has_level: hasLevel, sort_order: Number(order), is_active: active },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật diện an sinh.' : 'Đã thêm diện an sinh.')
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
            placeholder="VD: nguoi_co_cong"
            value={code}
            error={errors.code}
            onChange={(e) => setCode(e.target.value.toLowerCase())}
          />
        </div>
        <Input label="Thứ tự" inputMode="numeric" value={order} error={errors.order} onChange={(e) => setOrder(e.target.value)} />
      </div>
      <Input
        label="Tên diện *"
        placeholder="VD: Người có công với cách mạng"
        value={name}
        error={errors.name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex flex-wrap gap-x-6">
        <Checkbox label="Cần ghi mức độ (VD: khuyết tật nặng, đặc biệt nặng)" checked={hasLevel} onChange={setHasLevel} />
        {isAdmin ? <Checkbox label="Đang sử dụng" checked={active} onChange={setActive} /> : null}
      </div>
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Thêm diện'} loading={save.isPending} />
    </form>
  )
}
