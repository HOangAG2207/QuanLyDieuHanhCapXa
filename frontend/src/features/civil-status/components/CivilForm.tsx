import { useMemo, useState, type FormEvent } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { toast } from '../../../stores/toastStore'
import { ChoiceCards, FormActions, Section } from '../../population/components/common'
import { entries, todayISO } from '../../population/labels'
import type { MaritalStatus } from '../../population/types'
import { useEthnicities, useHamlets } from '../../residents/api'
import { buildHamletTreeList, formatHamletOptionLabel } from '../../residents/areaLevels'
import { useSaveCivilRegistration } from '../api'
import {
  changeKindLabels,
  civilTypeColors,
  civilTypeHints,
  civilTypeLabels,
  confirmedStatusLabels,
  guardianshipLabels,
  partySlots,
  recognitionLabels,
  roleLabel,
  type PartySlot,
} from '../labels'
import type {
  ChangeKind,
  CivilDetails,
  CivilRegistration,
  CivilType,
  GuardianshipType,
  PartyRole,
  RecognitionType,
} from '../types'
import { emptyParty, partyFromRecord, partyPayload, validateParty, type PartyDraft } from './partyDraft'
import { PartyFields } from './PartyFields'

type Drafts = Partial<Record<PartyRole, PartyDraft>>

function initialDrafts(type: CivilType, editing: CivilRegistration | null): Drafts {
  const out: Drafts = {}
  for (const slot of partySlots[type]) {
    const existing = editing?.parties.find((p) => p.role === slot.role)
    out[slot.role] = existing ? partyFromRecord(existing) : emptyParty(slot)
  }
  return out
}

const s = (v?: string | null) => v ?? ''
const orNull = (v: string) => (v.trim() ? v.trim() : null)

/** Slot of the parent in "nhận cha, mẹ, con", whose gender follows the recognition type. */
function effectiveSlot(slot: PartySlot, type: CivilType, recognition: string): PartySlot {
  if (type === 'parent_child' && slot.role === 'parent' && recognition) {
    return { ...slot, gender: recognition === 'father' ? 'male' : 'female' }
  }
  return slot
}

export function CivilForm({
  editing,
  initialType,
  onClose,
}: {
  editing: CivilRegistration | null
  initialType: CivilType
  onClose: () => void
}) {
  const save = useSaveCivilRegistration()
  const { data: ethnicities = [] } = useEthnicities()
  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const hamletTree = useMemo(() => buildHamletTreeList(hamlets?.data ?? []), [hamlets])

  const [type, setType] = useState<CivilType>(editing?.registration_type ?? initialType)
  const [regNo, setRegNo] = useState(s(editing?.registration_no))
  const [bookNo, setBookNo] = useState(s(editing?.book_no))
  const [regDate, setRegDate] = useState(editing?.registered_date ?? todayISO())
  const [hamletId, setHamletId] = useState(s(editing?.hamlet_id))
  const [signerName, setSignerName] = useState(s(editing?.signer_name))
  const [signerPosition, setSignerPosition] = useState(s(editing?.signer_position))
  const [note, setNote] = useState(s(editing?.note))

  const d = editing?.details ?? {}
  const [birthPlace, setBirthPlace] = useState(s(d.birth_place))
  const [deathDate, setDeathDate] = useState(s(d.death_date))
  const [deathPlace, setDeathPlace] = useState(s(d.death_place))
  const [deathCause, setDeathCause] = useState(s(d.death_cause))
  const [purpose, setPurpose] = useState(s(d.purpose))
  const [confirmedStatus, setConfirmedStatus] = useState<string>(s(d.confirmed_status))
  const [validUntil, setValidUntil] = useState(s(d.valid_until))
  const [recognition, setRecognition] = useState<string>(s(d.recognition_type))
  const [guardianship, setGuardianship] = useState<string>(s(d.guardianship_type))
  const [changeKind, setChangeKind] = useState<string>(s(d.change_kind))
  const [changedField, setChangedField] = useState(s(d.changed_field))
  const [oldValue, setOldValue] = useState(s(d.old_value))
  const [newValue, setNewValue] = useState(s(d.new_value))
  const [reason, setReason] = useState(s(d.reason))

  const [drafts, setDrafts] = useState<Drafts>(() => initialDrafts(type, editing))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const slots = partySlots[type].map((slot) => effectiveSlot(slot, type, recognition))
  const linkedId = (role: PartyRole) => {
    const p = drafts[role]
    return p?.enabled && p.mode === 'linked' ? p.resident_id : ''
  }
  /**
   * Residents a slot cannot pick: the other parties must be different people, except the
   * declarant, who may be one of them (e.g. the father) but not the newborn or the deceased.
   */
  const excludedFor = (role: PartyRole): string[] => {
    if (role === 'declarant') {
      const main = type === 'birth' || type === 'death' ? linkedId(slots[0].role) : ''
      return main ? [main] : []
    }
    return slots.filter((x) => x.role !== role && x.role !== 'declarant').map((x) => linkedId(x.role)).filter(Boolean)
  }

  const changeType = (t: CivilType) => {
    setType(t)
    setDrafts(initialDrafts(t, null))
    setErrors({})
  }

  const details = (): CivilDetails => {
    switch (type) {
      case 'birth':
        return { birth_place: orNull(birthPlace) }
      case 'death':
        return { death_date: deathDate || null, death_place: orNull(deathPlace), death_cause: orNull(deathCause) }
      case 'marital_status':
        return {
          purpose: orNull(purpose),
          confirmed_status: (confirmedStatus || null) as MaritalStatus | null,
          valid_until: validUntil || null,
        }
      case 'parent_child':
        return { recognition_type: (recognition || null) as RecognitionType | null }
      case 'guardianship':
        return { guardianship_type: (guardianship || null) as GuardianshipType | null }
      case 'civil_status_change':
        return {
          change_kind: (changeKind || null) as ChangeKind | null,
          changed_field: orNull(changedField),
          old_value: orNull(oldValue),
          new_value: orNull(newValue),
          reason: orNull(reason),
        }
      default:
        return {}
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!regNo.trim()) found.regNo = 'Vui lòng nhập số đăng ký'
    if (!regDate) found.regDate = 'Vui lòng chọn ngày đăng ký'
    else if (regDate > todayISO()) found.regDate = 'Ngày đăng ký không được ở tương lai'
    if (type === 'birth' && !birthPlace.trim()) found.birthPlace = 'Vui lòng nhập nơi sinh'
    if (type === 'death') {
      if (!deathDate) found.deathDate = 'Vui lòng chọn ngày chết'
      else if (regDate && deathDate > regDate) found.deathDate = 'Ngày chết không thể sau ngày đăng ký'
      if (!deathPlace.trim()) found.deathPlace = 'Vui lòng nhập nơi chết'
    }
    if (type === 'marital_status') {
      if (!purpose.trim()) found.purpose = 'Vui lòng nhập mục đích sử dụng'
      if (!confirmedStatus) found.confirmedStatus = 'Vui lòng chọn tình trạng hôn nhân'
    }
    if (type === 'parent_child' && !recognition) found.recognition = 'Vui lòng chọn nhận cha hoặc nhận mẹ'
    if (type === 'guardianship' && !guardianship) found.guardianship = 'Vui lòng chọn hình thức giám hộ'
    if (type === 'civil_status_change') {
      if (!changeKind) found.changeKind = 'Vui lòng chọn hình thức'
      if (!changedField.trim()) found.changedField = 'Vui lòng nhập nội dung thay đổi, cải chính'
      if (!newValue.trim()) found.newValue = 'Vui lòng nhập thông tin sau khi thay đổi'
      if (!reason.trim()) found.reason = 'Vui lòng nhập lý do'
    }
    for (const slot of slots) {
      const draft = drafts[slot.role]
      const msg = draft ? validateParty(slot, draft) : null
      if (msg) found[`party.${slot.role}`] = msg
    }
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error(Object.values(found)[0])
      return
    }

    const parties = slots
      .filter((slot) => drafts[slot.role]?.enabled)
      .map((slot) => partyPayload(slot, drafts[slot.role] as PartyDraft))

    save.mutate(
      {
        id: editing?.id,
        body: {
          registration_type: type,
          registration_no: regNo.trim(),
          book_no: orNull(bookNo),
          registered_date: regDate,
          hamlet_id: hamletId || null,
          signer_name: orNull(signerName),
          signer_position: orNull(signerPosition),
          note: orNull(note),
          details: details(),
          parties,
        },
      },
      {
        onSuccess: () => {
          toast.success(editing ? 'Đã cập nhật đăng ký hộ tịch.' : `Đã đăng ký ${civilTypeLabels[type].toLowerCase()}.`)
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Lưu đăng ký hộ tịch thất bại'),
      },
    )
  }

  const grid = 'grid grid-cols-1 gap-4 sm:grid-cols-2'

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title="Loại việc hộ tịch">
        {editing ? (
          <Badge color={civilTypeColors[type]}>{civilTypeLabels[type]}</Badge>
        ) : (
          <Select label="Loại việc *" value={type} onChange={(e) => changeType(e.target.value as CivilType)}>
            {entries(civilTypeLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        )}
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{civilTypeHints[type]}</p>
      </Section>

      <Section title="Thông tin đăng ký" accent="indigo">
        <div className={grid}>
          <Input label="Số đăng ký *" value={regNo} error={errors.regNo} onChange={(e) => setRegNo(e.target.value)} />
          <Input label="Quyển số" value={bookNo} onChange={(e) => setBookNo(e.target.value)} />
          <DatePicker label="Ngày đăng ký *" value={regDate} onChange={setRegDate} error={errors.regDate} />
          <Select label="Đơn vị" value={hamletId} onChange={(e) => setHamletId(e.target.value)}>
            <option value="">-- Theo nơi ở của người được đăng ký --</option>
            {hamletTree.map(({ hamlet, depth }) => (
              <option key={hamlet.id} value={hamlet.id}>
                {formatHamletOptionLabel(hamlet, depth)}
              </option>
            ))}
          </Select>
          <Input label="Người ký" value={signerName} onChange={(e) => setSignerName(e.target.value)} />
          <Input label="Chức vụ người ký" value={signerPosition} onChange={(e) => setSignerPosition(e.target.value)} />
        </div>
      </Section>

      {type === 'marriage' ? null : (
        <Section title={`Nội dung ${civilTypeLabels[type].toLowerCase()}`} accent="amber">
          {type === 'birth' ? (
            <Input
              label="Nơi sinh *"
              placeholder="VD: Trạm Y tế xã, Bệnh viện Đa khoa tỉnh..."
              value={birthPlace}
              error={errors.birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
            />
          ) : null}
          {type === 'death' ? (
            <>
              <div className={grid}>
                <DatePicker label="Ngày chết *" value={deathDate} onChange={setDeathDate} error={errors.deathDate} />
                <Input label="Nguyên nhân" value={deathCause} onChange={(e) => setDeathCause(e.target.value)} />
              </div>
              <Input label="Nơi chết *" value={deathPlace} error={errors.deathPlace} onChange={(e) => setDeathPlace(e.target.value)} />
            </>
          ) : null}
          {type === 'marital_status' ? (
            <>
              <div className={grid}>
                <Select
                  label="Tình trạng hôn nhân được xác nhận *"
                  value={confirmedStatus}
                  error={errors.confirmedStatus}
                  onChange={(e) => setConfirmedStatus(e.target.value)}
                >
                  <option value="">-- Chọn --</option>
                  {entries(confirmedStatusLabels).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
                <DatePicker label="Có giá trị đến" value={validUntil} onChange={setValidUntil} placeholder="Mặc định 6 tháng" />
              </div>
              <Input
                label="Mục đích sử dụng *"
                placeholder="VD: Đăng ký kết hôn, mua bán nhà đất..."
                value={purpose}
                error={errors.purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </>
          ) : null}
          {type === 'parent_child' ? (
            <>
              <ChoiceCards
                label="Nội dung nhận"
                required
                value={recognition as RecognitionType}
                options={entries(recognitionLabels)}
                onChange={setRecognition}
              />
              {errors.recognition ? <p className="text-xs text-red-600">{errors.recognition}</p> : null}
            </>
          ) : null}
          {type === 'guardianship' ? (
            <>
              <ChoiceCards
                label="Hình thức giám hộ"
                required
                value={guardianship as GuardianshipType}
                options={entries(guardianshipLabels)}
                onChange={setGuardianship}
              />
              {errors.guardianship ? <p className="text-xs text-red-600">{errors.guardianship}</p> : null}
            </>
          ) : null}
          {type === 'civil_status_change' ? (
            <>
              <ChoiceCards
                label="Hình thức"
                required
                value={changeKind as ChangeKind}
                options={entries(changeKindLabels)}
                onChange={setChangeKind}
              />
              {errors.changeKind ? <p className="text-xs text-red-600">{errors.changeKind}</p> : null}
              <Input
                label="Nội dung thay đổi, cải chính *"
                placeholder="VD: Họ, chữ đệm, tên; ngày sinh; dân tộc..."
                value={changedField}
                error={errors.changedField}
                onChange={(e) => setChangedField(e.target.value)}
              />
              <div className={grid}>
                <Input label="Thông tin trước" value={oldValue} onChange={(e) => setOldValue(e.target.value)} />
                <Input label="Thông tin sau *" value={newValue} error={errors.newValue} onChange={(e) => setNewValue(e.target.value)} />
              </div>
              <Textarea label="Lý do *" rows={2} value={reason} error={errors.reason} onChange={(e) => setReason(e.target.value)} />
            </>
          ) : null}
        </Section>
      )}

      <Section title="Người liên quan" accent="emerald">
        {slots.map((slot) => {
          const draft = drafts[slot.role] ?? emptyParty(slot)
          const createdResident = Boolean(editing?.parties.find((p) => p.role === slot.role)?.created_resident)
          return (
            <PartyFields
              key={slot.role}
              slot={slot}
              label={roleLabel({ registration_type: type, details: { recognition_type: (recognition || null) as RecognitionType | null } }, slot.role)}
              draft={draft}
              ethnicities={ethnicities}
              error={errors[`party.${slot.role}`]}
              excludeIds={excludedFor(slot.role)}
              linkLocked={createdResident}
              onChange={(next) => setDrafts((prev) => ({ ...prev, [slot.role]: next }))}
            />
          )
        })}
      </Section>

      <Textarea label="Ghi chú" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      <FormActions onCancel={onClose} submitLabel={editing ? 'Lưu thay đổi' : 'Đăng ký'} loading={save.isPending} />
    </form>
  )
}
