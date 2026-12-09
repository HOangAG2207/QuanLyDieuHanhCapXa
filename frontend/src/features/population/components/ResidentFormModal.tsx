import { useState, type FormEvent } from 'react'
import { DatePicker } from '../../../components/ui/DatePicker'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { ApiError } from '../../../lib/apiClient'
import { toast } from '../../../stores/toastStore'
import { useEthnicities, useHamlets, useReligions, useSchools } from '../../residents/api'
import { CascadingAreaSelect } from '../../residents/components/CascadingAreaSelect'
import { useCreateResident, useUpdateResident } from '../api'
import {
  educationLabels,
  entries,
  genderLabels,
  maritalLabels,
  militaryLabels,
  nullable,
  todayISO,
} from '../labels'
import type { Gender, MaritalStatus, Resident, ResidentPayload } from '../types'
import { Checkbox, ChoiceCards, FormActions, Section } from './common'
import { ResidentPicker } from './ResidentPicker'

type FormState = {
  hamlet_id: string
  full_name: string
  other_name: string
  date_of_birth: string
  gender: Gender
  ethnicity_id: string
  religion_id: string
  nationality: string
  birth_place: string
  hometown: string
  father_resident_id: string
  mother_resident_id: string
  personal_id: string
  id_issued_date: string
  id_issued_place: string
  phone: string
  email: string
  occupation: string
  workplace: string
  education_level: string
  qualification: string
  school_id: string
  class_name: string
  marital_status: MaritalStatus
  military_status: string
  is_party_member: boolean
  party_joined_date: string
  is_youth_union_member: boolean
  youth_union_joined_date: string
  health_insurance_no: string
  health_insurance_expiry: string
  note: string
}

function initialState(r?: Resident | null): FormState {
  return {
    hamlet_id: r?.hamlet_id ?? '',
    full_name: r?.full_name ?? '',
    other_name: r?.other_name ?? '',
    date_of_birth: r?.date_of_birth ?? '',
    gender: r?.gender ?? 'male',
    ethnicity_id: r?.ethnicity_id ?? '',
    religion_id: r?.religion_id ?? '',
    nationality: r?.nationality ?? 'Việt Nam',
    birth_place: r?.birth_place ?? '',
    hometown: r?.hometown ?? '',
    father_resident_id: r?.father_resident_id ?? '',
    mother_resident_id: r?.mother_resident_id ?? '',
    personal_id: r?.personal_id ?? '',
    id_issued_date: r?.id_issued_date ?? '',
    id_issued_place: r?.id_issued_place ?? '',
    phone: r?.phone ?? '',
    email: r?.email ?? '',
    occupation: r?.occupation ?? '',
    workplace: r?.workplace ?? '',
    education_level: r?.education_level ?? '',
    qualification: r?.qualification ?? '',
    school_id: r?.school_id ?? '',
    class_name: r?.class_name ?? '',
    marital_status: r?.marital_status ?? 'single',
    military_status: r?.military_status ?? '',
    is_party_member: r?.is_party_member ?? false,
    party_joined_date: r?.party_joined_date ?? '',
    is_youth_union_member: r?.is_youth_union_member ?? false,
    youth_union_joined_date: r?.youth_union_joined_date ?? '',
    health_insurance_no: r?.health_insurance_no ?? '',
    health_insurance_expiry: r?.health_insurance_expiry ?? '',
    note: r?.note ?? '',
  }
}

type Errors = Partial<Record<keyof FormState, string>>

function validate(f: FormState): Errors {
  const e: Errors = {}
  const today = todayISO()
  if (f.full_name.trim().length < 2) e.full_name = 'Vui lòng nhập họ và tên'
  if (!f.date_of_birth) e.date_of_birth = 'Vui lòng chọn ngày sinh'
  else if (f.date_of_birth > today) e.date_of_birth = 'Ngày sinh không được ở tương lai'
  if (f.personal_id && !/^\d{12}$/.test(f.personal_id.trim()))
    e.personal_id = 'Số định danh phải gồm đúng 12 chữ số'
  if (f.id_issued_date && !f.personal_id.trim()) e.id_issued_date = 'Chỉ nhập ngày cấp khi đã có số CCCD'
  if (f.id_issued_date && f.date_of_birth && f.id_issued_date < f.date_of_birth)
    e.id_issued_date = 'Ngày cấp phải sau ngày sinh'
  if (f.email && !f.email.includes('@')) e.email = 'Email không hợp lệ'
  if (f.phone && !/^[0-9+ .]{8,20}$/.test(f.phone.trim())) e.phone = 'Số điện thoại không hợp lệ'
  if (f.is_party_member && f.party_joined_date && f.party_joined_date < f.date_of_birth)
    e.party_joined_date = 'Ngày vào Đảng phải sau ngày sinh'
  if (f.is_youth_union_member && f.youth_union_joined_date && f.youth_union_joined_date < f.date_of_birth)
    e.youth_union_joined_date = 'Ngày vào Đoàn phải sau ngày sinh'
  return e
}

function toPayload(f: FormState, status: Resident['status']): ResidentPayload {
  return {
    hamlet_id: nullable(f.hamlet_id),
    full_name: f.full_name.trim(),
    other_name: nullable(f.other_name),
    date_of_birth: f.date_of_birth,
    gender: f.gender,
    ethnicity_id: nullable(f.ethnicity_id),
    religion_id: nullable(f.religion_id),
    nationality: f.nationality.trim() || 'Việt Nam',
    birth_place: nullable(f.birth_place),
    hometown: nullable(f.hometown),
    father_resident_id: nullable(f.father_resident_id),
    mother_resident_id: nullable(f.mother_resident_id),
    personal_id: nullable(f.personal_id),
    id_issued_date: nullable(f.id_issued_date),
    id_issued_place: nullable(f.id_issued_place),
    phone: nullable(f.phone),
    email: nullable(f.email),
    occupation: nullable(f.occupation),
    workplace: nullable(f.workplace),
    education_level: nullable(f.education_level),
    qualification: nullable(f.qualification),
    school_id: nullable(f.school_id),
    class_name: nullable(f.class_name),
    marital_status: f.marital_status,
    military_status: nullable(f.military_status),
    is_party_member: f.is_party_member,
    party_joined_date: f.is_party_member ? nullable(f.party_joined_date) : null,
    is_youth_union_member: f.is_youth_union_member,
    youth_union_joined_date: f.is_youth_union_member ? nullable(f.youth_union_joined_date) : null,
    health_insurance_no: nullable(f.health_insurance_no),
    health_insurance_expiry: nullable(f.health_insurance_expiry),
    status,
    note: nullable(f.note),
  }
}

/**
 * Create / edit a resident. The resident's status is not edited here: it follows the
 * population changes (chuyển đi / đến) and civil registrations (khai tử).
 */
export function ResidentFormModal({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean
  editing: Resident | null
  onClose: () => void
  onSaved?: (r: Resident) => void
}) {
  return (
    <Modal
      open={open}
      title={editing ? `Cập nhật hồ sơ: ${editing.full_name}` : 'Thêm nhân khẩu mới'}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {open ? <ResidentForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} onSaved={onSaved} /> : null}
    </Modal>
  )
}

function ResidentForm({
  editing,
  onClose,
  onSaved,
}: {
  editing: Resident | null
  onClose: () => void
  onSaved?: (r: Resident) => void
}) {
  const [form, setForm] = useState<FormState>(() => initialState(editing))
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const { data: hamlets } = useHamlets({ page: 1, pageSize: 100 })
  const { data: ethnicities = [] } = useEthnicities()
  const { data: religions = [] } = useReligions()
  const { data: schools } = useSchools({ page: 1, pageSize: 100 })
  const createMutation = useCreateResident()
  const updateMutation = useUpdateResident()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Vui lòng kiểm tra lại các trường được đánh dấu.')
      return
    }
    const body = toPayload(form, editing?.status ?? 'active')
    const handlers = {
      onSuccess: (res: { data: Resident }) => {
        toast.success(editing ? `Đã cập nhật hồ sơ "${body.full_name}".` : `Đã thêm nhân khẩu "${body.full_name}".`)
        onSaved?.(res.data)
        onClose()
      },
      onError: (err: Error) =>
        toast.error(err instanceof ApiError ? err.message : 'Lưu hồ sơ nhân khẩu thất bại'),
    }
    if (editing) updateMutation.mutate({ id: editing.id, body }, handlers)
    else createMutation.mutate(body, handlers)
  }

  const text = (key: keyof FormState, label: string, extra: Record<string, unknown> = {}) => (
    <Input
      label={label}
      value={form[key] as string}
      error={errors[key]}
      onChange={(e) => set(key, e.target.value as never)}
      {...extra}
    />
  )
  const date = (key: keyof FormState, label: string) => (
    <DatePicker
      label={label}
      value={form[key] as string}
      onChange={(v) => set(key, v as never)}
      error={errors[key]}
    />
  )

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title="1. Thông tin nhân thân">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {text('full_name', 'Họ và tên *', { placeholder: 'Nhập họ và tên đầy đủ' })}
          {text('other_name', 'Tên gọi khác')}
          {date('date_of_birth', 'Ngày sinh *')}
          <ChoiceCards label="Giới tính" required value={form.gender} options={entries(genderLabels)} onChange={(v) => set('gender', v)} />
          <Select label="Dân tộc" value={form.ethnicity_id} onChange={(e) => set('ethnicity_id', e.target.value)}>
            <option value="">-- Chọn dân tộc --</option>
            {ethnicities.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
          <Select label="Tôn giáo" value={form.religion_id} onChange={(e) => set('religion_id', e.target.value)}>
            <option value="">-- Chọn tôn giáo --</option>
            {religions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
          {text('nationality', 'Quốc tịch')}
          {text('birth_place', 'Nơi sinh', { placeholder: 'Xã/Phường, Tỉnh/Thành phố' })}
          {text('hometown', 'Quê quán', { placeholder: 'Xã/Phường, Tỉnh/Thành phố' })}
        </div>
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold text-slate-700">Đơn vị hành chính quản lý</p>
          <CascadingAreaSelect hamlets={hamlets?.data ?? []} value={form.hamlet_id} onChange={(v) => set('hamlet_id', v)} />
        </div>
      </Section>

      <Section title="2. Giấy tờ & liên hệ" accent="indigo">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {text('personal_id', 'Số định danh / CCCD (12 số)', { maxLength: 12, placeholder: 'Để trống nếu chưa cấp' })}
          {date('id_issued_date', 'Ngày cấp')}
          {text('id_issued_place', 'Nơi cấp', { placeholder: 'VD: Cục Cảnh sát QLHC về TTXH' })}
          {text('phone', 'Số điện thoại')}
          {text('email', 'Email', { type: 'email' })}
          {text('occupation', 'Nghề nghiệp')}
          <div className="sm:col-span-2">{text('workplace', 'Nơi làm việc')}</div>
        </div>
      </Section>

      <Section title="3. Học vấn" accent="emerald">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Trình độ học vấn" value={form.education_level} onChange={(e) => set('education_level', e.target.value)}>
            <option value="">-- Chưa cập nhật --</option>
            {entries(educationLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          {text('qualification', 'Chuyên môn / Ngành học')}
          <Select label="Trường đang học" value={form.school_id} onChange={(e) => set('school_id', e.target.value)}>
            <option value="">-- Không / Chưa cập nhật --</option>
            {(schools?.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          {text('class_name', 'Lớp')}
        </div>
      </Section>

      <Section title="4. Hôn nhân & nghĩa vụ" accent="amber">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Tình trạng hôn nhân" value={form.marital_status} onChange={(e) => set('marital_status', e.target.value as MaritalStatus)}>
            {entries(maritalLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select label="Nghĩa vụ quân sự" value={form.military_status} onChange={(e) => set('military_status', e.target.value)}>
            <option value="">-- Chưa cập nhật --</option>
            {entries(militaryLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Checkbox label="Đảng viên" checked={form.is_party_member} onChange={(v) => set('is_party_member', v)} />
          {form.is_party_member ? date('party_joined_date', 'Ngày vào Đảng') : <div className="hidden sm:block" />}
          <Checkbox label="Đoàn viên" checked={form.is_youth_union_member} onChange={(v) => set('is_youth_union_member', v)} />
          {form.is_youth_union_member ? date('youth_union_joined_date', 'Ngày vào Đoàn') : null}
        </div>
      </Section>

      <Section title="5. Bảo hiểm y tế" accent="rose">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {text('health_insurance_no', 'Số thẻ BHYT')}
          {date('health_insurance_expiry', 'Hạn sử dụng thẻ')}
        </div>
        <p className="text-xs text-slate-500">
          Diện chính sách / bảo trợ xã hội được cập nhật ở tab <strong>An sinh</strong> trong hồ sơ nhân khẩu.
        </p>
      </Section>

      <Section title="6. Quan hệ gia đình">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ResidentPicker
            label="Cha"
            gender="male"
            value={form.father_resident_id}
            excludeIds={editing ? [editing.id] : []}
            onChange={(id) => set('father_resident_id', id)}
          />
          <ResidentPicker
            label="Mẹ"
            gender="female"
            value={form.mother_resident_id}
            excludeIds={editing ? [editing.id] : []}
            onChange={(id) => set('mother_resident_id', id)}
          />
        </div>
        <Textarea label="Ghi chú" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} />
      </Section>

      <FormActions
        onCancel={onClose}
        submitLabel={editing ? 'Lưu thay đổi' : 'Thêm nhân khẩu'}
        loading={createMutation.isPending || updateMutation.isPending}
      />
    </form>
  )
}
