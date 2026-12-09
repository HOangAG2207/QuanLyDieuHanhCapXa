import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useHamlets } from '../../residents/api'
import { CascadingAreaSelect } from '../../residents/components/CascadingAreaSelect'
import {
  useAddHouseholdMember,
  useHousehold,
  useRelationshipTypes,
  useRemoveHouseholdMember,
  useSaveHousehold,
} from '../api'
import {
  entries,
  formatDateVN,
  genderLabels,
  householdStatusLabels,
  nullable,
  povertyColors,
  povertyLabels,
  todayISO,
} from '../labels'
import type { Household, HouseholdMember, HouseholdStatus, PovertyStatus } from '../types'
import { Field, FieldGrid, FormActions, Section } from './common'
import { ResidentPicker } from './ResidentPicker'

// ---- Create / edit ----

export function HouseholdFormModal({
  open,
  editing,
  onClose,
}: {
  open: boolean
  editing: Household | null
  onClose: () => void
}) {
  return (
    <Modal open={open} title={editing ? `Cập nhật hộ ${editing.household_code}` : 'Thêm hộ gia đình'} onClose={onClose} maxWidthClass="max-w-2xl">
      {open ? <HouseholdForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} /> : null}
    </Modal>
  )
}

function HouseholdForm({ editing, onClose }: { editing: Household | null; onClose: () => void }) {
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  // Members are needed to choose a new head among them.
  const { data: detail } = useHousehold(editing?.id)
  const save = useSaveHousehold()
  const [code, setCode] = useState(editing?.household_code ?? '')
  const [hamletId, setHamletId] = useState(editing?.hamlet_id ?? '')
  const [address, setAddress] = useState(editing?.address_detail ?? '')
  const [headId, setHeadId] = useState(editing?.head_resident_id ?? '')
  const [poverty, setPoverty] = useState<PovertyStatus>(editing?.poverty_status ?? 'none')
  const [povertyYear, setPovertyYear] = useState(editing?.poverty_year ? String(editing.poverty_year) : '')
  const [status, setStatus] = useState<HouseholdStatus>(editing?.status ?? 'active')
  const [note, setNote] = useState(editing?.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const members = (detail?.members ?? []).filter((m) => m.is_current)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!code.trim()) found.code = 'Vui lòng nhập mã hộ'
    if (!hamletId) found.hamlet = 'Vui lòng chọn đơn vị hành chính'
    if (address.trim().length < 2) found.address = 'Vui lòng nhập địa chỉ'
    const year = Number(povertyYear)
    if (poverty !== 'none' && (!povertyYear || !Number.isInteger(year) || year < 2000 || year > new Date().getFullYear() + 1))
      found.povertyYear = 'Nhập năm rà soát hợp lệ'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    save.mutate(
      {
        id: editing?.id,
        body: {
          household_code: code.trim(),
          hamlet_id: hamletId,
          address_detail: address.trim(),
          head_resident_id: status === 'dissolved' ? null : nullable(headId),
          poverty_status: poverty,
          poverty_year: poverty === 'none' ? null : year,
          status,
          note: nullable(note),
        },
      },
      {
        onSuccess: () => {
          toast.success(editing ? `Đã cập nhật hộ ${code}.` : `Đã thêm hộ ${code}.`)
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu hộ gia đình thất bại'),
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title="Thông tin hộ">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Mã hộ *" value={code} error={errors.code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="VD: HO-AG011" />
          {editing ? (
            <Select label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value as HouseholdStatus)}>
              {entries(householdStatusLabels).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold text-slate-700">
            Đơn vị hành chính <span className="text-red-500">*</span>
          </p>
          <CascadingAreaSelect hamlets={hamlets?.data ?? []} value={hamletId} onChange={setHamletId} required error={errors.hamlet} />
        </div>
        <Input label="Địa chỉ *" value={address} error={errors.address} onChange={(e) => setAddress(e.target.value)} placeholder="Số nhà, đường, khóm/ấp" />
        {editing ? (
          <Select label="Chủ hộ" value={headId} onChange={(e) => setHeadId(e.target.value)} disabled={status === 'dissolved'}>
            <option value="">-- Chưa có chủ hộ --</option>
            {members.map((m) => (
              <option key={m.resident_id} value={m.resident_id}>
                {m.resident_name} ({m.relationship_name})
              </option>
            ))}
          </Select>
        ) : (
          <ResidentPicker label="Chủ hộ" status="active" value={headId} onChange={(id) => setHeadId(id)} />
        )}
        {editing ? (
          <p className="text-xs text-slate-500">Chủ hộ mới phải là thành viên hiện tại của hộ; chủ hộ cũ chuyển sang quan hệ “Khác”.</p>
        ) : (
          <p className="text-xs text-slate-500">Chủ hộ được tự động thêm vào hộ với quan hệ “Chủ hộ”.</p>
        )}
      </Section>
      <Section title="Hộ nghèo / cận nghèo" accent="rose">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Diện hộ" value={poverty} onChange={(e) => setPoverty(e.target.value as PovertyStatus)}>
            {entries(povertyLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {v === 'none' ? 'Không thuộc diện' : l}
              </option>
            ))}
          </Select>
          {poverty !== 'none' ? (
            <Input label="Năm rà soát *" type="number" value={povertyYear} error={errors.povertyYear} onChange={(e) => setPovertyYear(e.target.value)} />
          ) : null}
        </div>
        <Textarea label="Ghi chú" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Section>
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Thêm hộ'} loading={save.isPending} />
    </form>
  )
}

// ---- Detail with members ----

export function HouseholdDetailModal({ householdId, onClose }: { householdId: string | null; onClose: () => void }) {
  const { data: h, isPending } = useHousehold(householdId)
  return (
    <Modal open={Boolean(householdId)} title={h ? `Hộ ${h.household_code}` : 'Hộ gia đình'} onClose={onClose} maxWidthClass="max-w-3xl">
      {isPending || !h ? <p className="text-sm text-slate-500">Đang tải...</p> : <HouseholdDetail h={h} />}
    </Modal>
  )
}

function HouseholdDetail({ h }: { h: Household }) {
  const canUpdate = useAuthStore((s) => s.hasPermission('households:update'))
  const [showFormer, setShowFormer] = useState(false)
  const [adding, setAdding] = useState(false)
  const members = h.members ?? []
  const current = members.filter((m) => m.is_current)
  const former = members.filter((m) => !m.is_current)

  return (
    <div className="space-y-4 text-sm">
      <Section title="Thông tin hộ">
        <FieldGrid>
          <Field label="Mã hộ">
            <span className="font-mono">{h.household_code}</span>
          </Field>
          <Field label="Trạng thái">
            <Badge color={h.status === 'active' ? 'emerald' : 'slate'} dot>
              {householdStatusLabels[h.status]}
            </Badge>
          </Field>
          <Field label="Chủ hộ">{h.head_resident_name}</Field>
          <Field label="Diện hộ">
            <Badge color={povertyColors[h.poverty_status]}>
              {povertyLabels[h.poverty_status]}
              {h.poverty_year ? ` (${h.poverty_year})` : ''}
            </Badge>
          </Field>
          <Field label="Đơn vị hành chính">{h.hamlet_name}</Field>
          <Field label="Số thành viên">{current.length}</Field>
          <Field label="Địa chỉ" wide>
            {h.address_detail}
          </Field>
          {h.note ? (
            <Field label="Ghi chú" wide>
              {h.note}
            </Field>
          ) : null}
        </FieldGrid>
      </Section>

      <Section
        title={`Thành viên hiện tại (${current.length})`}
        accent="emerald"
        actions={
          canUpdate && h.status === 'active' && !adding ? (
            <Button type="button" variant="secondary" onClick={() => setAdding(true)}>
              + Thêm thành viên
            </Button>
          ) : null
        }
      >
        {adding ? <AddMemberForm householdId={h.id} onDone={() => setAdding(false)} /> : null}
        <MemberTable h={h} members={current} canUpdate={canUpdate} />
      </Section>

      {former.length > 0 ? (
        <Section
          title={`Thành viên đã rời hộ (${former.length})`}
          accent="amber"
          actions={
            <Button type="button" variant="ghost" onClick={() => setShowFormer((v) => !v)}>
              {showFormer ? 'Ẩn' : 'Xem'}
            </Button>
          }
        >
          {showFormer ? <MemberTable h={h} members={former} canUpdate={false} /> : null}
        </Section>
      ) : null}
    </div>
  )
}

function MemberTable({ h, members, canUpdate }: { h: Household; members: HouseholdMember[]; canUpdate: boolean }) {
  const remove = useRemoveHouseholdMember()
  if (members.length === 0) return <p className="text-xs text-slate-500">Không có thành viên.</p>

  const onRemove = (m: HouseholdMember) => {
    const leftAt = window.prompt(`Ngày "${m.resident_name}" rời hộ (YYYY-MM-DD):`, todayISO())
    if (!leftAt) return
    remove.mutate(
      { householdId: h.id, memberId: m.id, leftAt },
      {
        onSuccess: () => toast.success(`Đã ghi nhận ${m.resident_name} rời hộ.`),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Thao tác thất bại'),
      },
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
          <tr>
            <th className="px-3 py-2">Họ tên</th>
            <th className="px-3 py-2">Quan hệ với chủ hộ</th>
            <th className="px-3 py-2">Ngày sinh</th>
            <th className="px-3 py-2">Vào hộ</th>
            {members.some((m) => m.left_at) ? <th className="px-3 py-2">Rời hộ</th> : null}
            {canUpdate ? <th className="px-3 py-2 text-right" /> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {members.map((m) => (
            <tr key={m.id}>
              <td className="px-3 py-2">
                <Link to={`/residents/${m.resident_id}`} className="font-semibold text-slate-900 hover:text-primary-700 hover:underline">
                  {m.resident_name}
                </Link>
                {m.gender ? <span className="ml-1.5 text-xs text-slate-500">{genderLabels[m.gender]}</span> : null}
              </td>
              <td className="px-3 py-2">
                {m.resident_id === h.head_resident_id ? <Badge color="indigo">Chủ hộ</Badge> : m.relationship_name}
              </td>
              <td className="px-3 py-2">{formatDateVN(m.date_of_birth)}</td>
              <td className="px-3 py-2">{formatDateVN(m.joined_at)}</td>
              {members.some((x) => x.left_at) ? <td className="px-3 py-2">{formatDateVN(m.left_at)}</td> : null}
              {canUpdate ? (
                <td className="px-3 py-2 text-right">
                  {m.resident_id !== h.head_resident_id ? (
                    <ActionIconButton icon="delete" label="Ghi nhận rời hộ" onClick={() => onRemove(m)} />
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AddMemberForm({ householdId, onDone }: { householdId: string; onDone: () => void }) {
  const { data: relationships = [] } = useRelationshipTypes()
  const add = useAddHouseholdMember()
  const [residentId, setResidentId] = useState('')
  const [relationshipId, setRelationshipId] = useState('')
  const [joinedAt, setJoinedAt] = useState(todayISO())

  const submit = () => {
    if (!residentId || !relationshipId || !joinedAt) {
      toast.error('Vui lòng chọn nhân khẩu, quan hệ với chủ hộ và ngày vào hộ.')
      return
    }
    add.mutate(
      { householdId, body: { resident_id: residentId, relationship_id: relationshipId, joined_at: joinedAt } },
      {
        onSuccess: () => {
          toast.success('Đã thêm thành viên vào hộ.')
          onDone()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Thêm thành viên thất bại'),
      },
    )
  }

  return (
    <div className="space-y-3 rounded-lg border border-primary-200 bg-primary-50/40 p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ResidentPicker label="Nhân khẩu" required status="active" value={residentId} onChange={(id) => setResidentId(id)} />
        <Select label="Quan hệ với chủ hộ *" value={relationshipId} onChange={(e) => setRelationshipId(e.target.value)}>
          <option value="">-- Chọn --</option>
          {relationships
            .filter((r) => r.code !== 'head')
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
        </Select>
        <DatePicker label="Ngày vào hộ *" value={joinedAt} onChange={setJoinedAt} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Huỷ
        </Button>
        <Button type="button" loading={add.isPending} onClick={submit}>
          Thêm vào hộ
        </Button>
      </div>
    </div>
  )
}
