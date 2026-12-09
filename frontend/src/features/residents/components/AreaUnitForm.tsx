import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { ApiError } from '../../../lib/apiClient'
import { selectIsSuperAdmin, useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useCreateHamlet, useUpdateHamlet } from '../api'
import { getAreaLevelMeta } from '../areaLevels'
import type { Hamlet } from '../types'

/**
 * Create or edit one administrative unit. The level is never chosen by hand: a new unit
 * takes it from where it is added (under a parent, or as a province), and an existing
 * unit keeps its own. Only the parent can change, among units one level up.
 */
export function AreaUnitForm({
  editing,
  level,
  parent,
  parentOptions,
  nextOrder,
  onClose,
}: {
  editing: Hamlet | null
  level: number
  /** Fixed parent for a new unit; ignored when editing. */
  parent: Hamlet | null
  /** Units one level up that an edited unit may be moved under. */
  parentOptions: Hamlet[]
  nextOrder: number
  onClose: () => void
}) {
  const create = useCreateHamlet()
  const update = useUpdateHamlet()
  const meta = getAreaLevelMeta(level)
  const isAdmin = useAuthStore(selectIsSuperAdmin)

  const [parentId, setParentId] = useState(editing?.parent_id ?? parent?.id ?? '')
  const [unitType, setUnitType] = useState(editing?.unit_type ?? meta.unitTypes[0].value)
  const [code, setCode] = useState(editing?.code ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  const [order, setOrder] = useState(String(editing?.sort_order ?? nextOrder))
  const [active, setActive] = useState(editing?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const typeOptions = meta.unitTypes.some((t) => t.value === unitType)
    ? meta.unitTypes
    : [...meta.unitTypes, { value: unitType, label: unitType }]

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (level > 1 && !parentId) found.parent = 'Vui lòng chọn đơn vị cấp trên'
    if (!code.trim()) found.code = 'Vui lòng nhập mã đơn vị'
    if (name.trim().length < 2) found.name = 'Tên đơn vị tối thiểu 2 ký tự'
    if (!/^\d+$/.test(order)) found.order = 'Thứ tự phải là số nguyên không âm'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const values = {
      parent_id: level > 1 ? parentId : '',
      level,
      unit_type: unitType,
      code: code.trim(),
      name: name.trim(),
      sort_order: Number(order),
      is_active: active,
    }
    const done = {
      onSuccess: () => {
        toast.success(editing ? `Đã cập nhật "${values.name}".` : `Đã thêm "${values.name}".`)
        onClose()
      },
      onError: (err: unknown) => toast.error(err instanceof ApiError ? err.message : 'Lưu thất bại'),
    }
    if (editing) update.mutate({ id: editing.id, values }, done)
    else create.mutate(values, done)
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
        {meta.label}
        {!editing && parent ? (
          <>
            {' · thuộc '}
            <strong className="text-slate-800">{parent.name}</strong>
          </>
        ) : null}
      </div>

      {editing && level > 1 ? (
        <Select label="Đơn vị cấp trên *" value={parentId} error={errors.parent} onChange={(e) => setParentId(e.target.value)}>
          <option value="">-- Chọn đơn vị cấp trên --</option>
          {parentOptions
            .filter((p) => p.is_active || p.id === editing.parent_id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </Select>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Loại đơn vị *" value={unitType} onChange={(e) => setUnitType(e.target.value)}>
          {typeOptions.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
        <Input label="Mã đơn vị *" placeholder="VD: 30280" value={code} error={errors.code} onChange={(e) => setCode(e.target.value)} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Tên đơn vị *"
            placeholder={level === 3 ? 'VD: Khóm Bình Khánh 1' : 'VD: Phường Long Xuyên'}
            value={name}
            error={errors.name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Input label="Thứ tự" inputMode="numeric" value={order} error={errors.order} onChange={(e) => setOrder(e.target.value)} />
      </div>
      {isAdmin ? (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Đang hoạt động
        </label>
      ) : null}

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" loading={create.isPending || update.isPending}>
          {editing ? 'Lưu thay đổi' : 'Thêm mới'}
        </Button>
      </div>
    </form>
  )
}
