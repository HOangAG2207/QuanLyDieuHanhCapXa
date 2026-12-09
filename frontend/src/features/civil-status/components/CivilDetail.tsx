import { Link } from 'react-router'
import { Badge } from '../../../components/ui/Badge'
import { Field, FieldGrid, Section } from '../../population/components/common'
import { formatDateVN, genderLabels } from '../../population/labels'
import { useCivilRegistration } from '../api'
import {
  changeKindLabels,
  civilTypeColors,
  civilTypeLabels,
  confirmedStatusLabels,
  guardianshipLabels,
  recognitionLabels,
  roleLabel,
} from '../labels'
import type { CivilRegistration } from '../types'

function DetailFields({ reg }: { reg: CivilRegistration }) {
  const d = reg.details
  switch (reg.registration_type) {
    case 'birth':
      return <Field label="Nơi sinh" wide>{d.birth_place}</Field>
    case 'death':
      return (
        <>
          <Field label="Ngày chết">{formatDateVN(d.death_date)}</Field>
          <Field label="Nguyên nhân">{d.death_cause}</Field>
          <Field label="Nơi chết" wide>{d.death_place}</Field>
        </>
      )
    case 'marital_status':
      return (
        <>
          <Field label="Tình trạng được xác nhận">{d.confirmed_status ? confirmedStatusLabels[d.confirmed_status] : null}</Field>
          <Field label="Có giá trị đến">{formatDateVN(d.valid_until)}</Field>
          <Field label="Mục đích sử dụng" wide>{d.purpose}</Field>
        </>
      )
    case 'parent_child':
      return <Field label="Nội dung">{d.recognition_type ? recognitionLabels[d.recognition_type] : null}</Field>
    case 'guardianship':
      return <Field label="Hình thức">{d.guardianship_type ? guardianshipLabels[d.guardianship_type] : null}</Field>
    case 'civil_status_change':
      return (
        <>
          <Field label="Hình thức">{d.change_kind ? changeKindLabels[d.change_kind] : null}</Field>
          <Field label="Nội dung">{d.changed_field}</Field>
          <Field label="Thông tin trước">{d.old_value}</Field>
          <Field label="Thông tin sau">{d.new_value}</Field>
          <Field label="Lý do" wide>{d.reason}</Field>
        </>
      )
    default:
      return null
  }
}

/** Read-only view of a registration, loaded by id. */
export function CivilDetail({ id }: { id: string }) {
  const { data: reg, isPending, isError } = useCivilRegistration(id)
  if (isPending) return <p className="py-6 text-center text-sm text-slate-500">Đang tải...</p>
  if (isError || !reg) return <p className="py-6 text-center text-sm text-red-600">Không tải được đăng ký hộ tịch.</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge color={civilTypeColors[reg.registration_type]}>{civilTypeLabels[reg.registration_type]}</Badge>
        <span className="text-sm text-slate-600">
          Số <strong className="font-mono">{reg.registration_no}</strong>
          {reg.book_no ? <> · Quyển {reg.book_no}</> : null} · ngày {formatDateVN(reg.registered_date)}
        </span>
      </div>

      <Section title="Thông tin đăng ký" accent="indigo">
        <FieldGrid>
          <Field label="Đơn vị">{reg.hamlet_name}</Field>
          <Field label="Người ký">
            {reg.signer_name ? `${reg.signer_name}${reg.signer_position ? ` — ${reg.signer_position}` : ''}` : null}
          </Field>
          {reg.registration_type === 'marriage' ? null : <DetailFields reg={reg} />}
          {reg.note ? <Field label="Ghi chú" wide>{reg.note}</Field> : null}
        </FieldGrid>
      </Section>

      <Section title="Người liên quan" accent="emerald">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {reg.parties.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 p-3 text-sm">
              <p className="text-xs font-semibold text-slate-500 uppercase">{roleLabel(reg, p.role)}</p>
              <p className="mt-1 font-semibold text-slate-900">
                {p.resident_id ? (
                  <Link to={`/residents/${p.resident_id}`} className="hover:text-primary-700 hover:underline">
                    {p.full_name}
                  </Link>
                ) : (
                  p.full_name
                )}
                {p.created_resident ? (
                  <Badge color="emerald" className="ml-2">
                    Hồ sơ tạo từ khai sinh
                  </Badge>
                ) : null}
              </p>
              <p className="mt-0.5 text-slate-600">
                {[p.gender ? genderLabels[p.gender] : null, p.date_of_birth ? `sinh ${formatDateVN(p.date_of_birth)}` : null, p.ethnicity_name]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </p>
              {p.personal_id ? <p className="font-mono text-[13px] text-slate-500">{p.personal_id}</p> : null}
              {p.address ? <p className="text-[13px] text-slate-500">{p.address}</p> : null}
              {p.relationship ? <p className="text-[13px] text-slate-500">Quan hệ: {p.relationship}</p> : null}
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
