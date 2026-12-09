import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionIconButton } from '../../../components/ui/ActionIconButton'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ApiError, apiRequest } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { useDeleteWelfare, useResident } from '../api'
import {
  changeTypeColors,
  changeTypeLabels,
  educationLabels,
  formatDateVN,
  genderLabels,
  maritalLabels,
  militaryLabels,
  povertyColors,
  povertyLabels,
  residenceBadge,
  residenceTypeColors,
  residenceTypeLabels,
  residentStatusColors,
  residentStatusLabels,
} from '../labels'
import type { Resident, ResidentWelfare } from '../types'
import { Field, FieldGrid, NoPermission, Section } from '../components/common'
import { ResidentFormModal } from '../components/ResidentFormModal'
import { WelfareFormModal } from '../components/WelfareFormModal'

type TabKey = 'personal' | 'education' | 'welfare' | 'household' | 'history'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'personal', label: 'Cá nhân' },
  { key: 'education', label: 'Học vấn & Nghĩa vụ' },
  { key: 'welfare', label: 'An sinh' },
  { key: 'household', label: 'Hộ & Cư trú' },
  { key: 'history', label: 'Lịch sử biến động' },
]

/** Resident profile with its related information split into tabs. */
export function ResidentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const canRead = useAuthStore((s) => s.hasPermission('residents:read'))
  const canUpdate = useAuthStore((s) => s.hasPermission('residents:update'))
  const [tab, setTab] = useState<TabKey>('personal')
  const [editOpen, setEditOpen] = useState(false)
  const { data: r, isPending, isError, error } = useResident(id)

  if (!canRead) return <NoPermission module="Nhân khẩu" />
  if (isPending) return <p className="p-6 text-sm text-slate-500">Đang tải hồ sơ nhân khẩu...</p>
  if (isError || !r) {
    return (
      <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p>{error instanceof ApiError ? error.message : 'Không tải được hồ sơ nhân khẩu.'}</p>
        <Button variant="secondary" onClick={() => navigate('/residents')}>
          Về danh sách nhân khẩu
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/residents" className="text-sm font-medium text-primary-700 hover:underline">
          ← Danh sách nhân khẩu
        </Link>
        {canUpdate ? <Button onClick={() => setEditOpen(true)}>Chỉnh sửa hồ sơ</Button> : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-700">
            {r.full_name.split(' ').pop()?.charAt(0)}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{r.full_name}</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {genderLabels[r.gender]} · {formatDateVN(r.date_of_birth)} ({r.age} tuổi)
              {r.personal_id ? (
                <>
                  {' '}
                  · CCCD <span className="font-mono font-semibold">{r.personal_id}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge color={residentStatusColors[r.status]} dot>
            {residentStatusLabels[r.status]}
            {r.date_of_death ? ` (${formatDateVN(r.date_of_death)})` : ''}
          </Badge>
          {r.hamlet_name ? <Badge color="sky">{r.hamlet_name}</Badge> : <Badge>Chưa gắn đơn vị</Badge>}
          {r.is_party_member ? <Badge color="red">Đảng viên</Badge> : null}
          {r.is_youth_union_member ? <Badge color="blue">Đoàn viên</Badge> : null}
          {(r.welfares ?? []).some((w) => w.is_active) ? <Badge color="purple">Diện chính sách</Badge> : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.key ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 text-sm">
        {tab === 'personal' ? <PersonalTab r={r} /> : null}
        {tab === 'education' ? <EducationTab r={r} /> : null}
        {tab === 'welfare' ? <WelfareTab r={r} canUpdate={canUpdate} /> : null}
        {tab === 'household' ? <HouseholdTab r={r} /> : null}
        {tab === 'history' ? <HistoryTab r={r} /> : null}
      </div>

      <ResidentFormModal open={editOpen} editing={r} onClose={() => setEditOpen(false)} />
    </div>
  )
}

function ResidentLink({ id, name }: { id?: string; name?: string }) {
  if (!id || !name) return <>—</>
  return (
    <Link to={`/residents/${id}`} className="text-primary-700 hover:underline">
      {name}
    </Link>
  )
}

function PersonalTab({ r }: { r: Resident }) {
  return (
    <>
      <Section title="Thông tin nhân thân">
        <FieldGrid>
          <Field label="Họ và tên">{r.full_name}</Field>
          <Field label="Tên gọi khác">{r.other_name}</Field>
          <Field label="Ngày sinh">{formatDateVN(r.date_of_birth)}</Field>
          <Field label="Giới tính">{genderLabels[r.gender]}</Field>
          <Field label="Dân tộc">{r.ethnicity_name}</Field>
          <Field label="Tôn giáo">{r.religion_name}</Field>
          <Field label="Quốc tịch">{r.nationality}</Field>
          <Field label="Đơn vị địa bàn">{r.hamlet_name}</Field>
          <Field label="Nơi sinh">{r.birth_place}</Field>
          <Field label="Quê quán">{r.hometown}</Field>
          {r.note ? (
            <Field label="Ghi chú" wide>
              {r.note}
            </Field>
          ) : null}
        </FieldGrid>
      </Section>
      <Section title="Giấy tờ & liên hệ" accent="indigo">
        <FieldGrid>
          <Field label="Số định danh / CCCD">{r.personal_id ?? 'Chưa cấp'}</Field>
          <Field label="Ngày cấp">{r.id_issued_date ? formatDateVN(r.id_issued_date) : null}</Field>
          <Field label="Nơi cấp" wide>
            {r.id_issued_place}
          </Field>
          <Field label="Số điện thoại">{r.phone}</Field>
          <Field label="Email">{r.email}</Field>
          <Field label="Nghề nghiệp">{r.occupation}</Field>
          <Field label="Nơi làm việc">{r.workplace}</Field>
        </FieldGrid>
      </Section>
      <Section title="Quan hệ gia đình" accent="emerald">
        <FieldGrid>
          <Field label="Cha">
            <ResidentLink id={r.father_resident_id} name={r.father_name} />
          </Field>
          <Field label="Mẹ">
            <ResidentLink id={r.mother_resident_id} name={r.mother_name} />
          </Field>
        </FieldGrid>
      </Section>
    </>
  )
}

function EducationTab({ r }: { r: Resident }) {
  return (
    <>
      <Section title="Học vấn" accent="emerald">
        <FieldGrid>
          <Field label="Trình độ học vấn">{r.education_level ? educationLabels[r.education_level] : null}</Field>
          <Field label="Chuyên môn / Ngành học">{r.qualification}</Field>
          <Field label="Trường đang học">{r.school_name}</Field>
          <Field label="Lớp">{r.class_name}</Field>
        </FieldGrid>
      </Section>
      <Section title="Hôn nhân & nghĩa vụ" accent="amber">
        <FieldGrid>
          <Field label="Tình trạng hôn nhân">{maritalLabels[r.marital_status]}</Field>
          <Field label="Nghĩa vụ quân sự">{r.military_status ? militaryLabels[r.military_status] : null}</Field>
          <Field label="Đảng viên">
            {r.is_party_member ? `Có${r.party_joined_date ? ` — vào Đảng ${formatDateVN(r.party_joined_date)}` : ''}` : 'Không'}
          </Field>
          <Field label="Đoàn viên">
            {r.is_youth_union_member
              ? `Có${r.youth_union_joined_date ? ` — vào Đoàn ${formatDateVN(r.youth_union_joined_date)}` : ''}`
              : 'Không'}
          </Field>
        </FieldGrid>
      </Section>
    </>
  )
}

function WelfareTab({ r, canUpdate }: { r: Resident; canUpdate: boolean }) {
  const [editing, setEditing] = useState<ResidentWelfare | null>(null)
  const [open, setOpen] = useState(false)
  const remove = useDeleteWelfare()
  const welfares = r.welfares ?? []
  const hh = r.current_household

  const onDelete = (w: ResidentWelfare) => {
    if (!window.confirm(`Xoá diện "${w.welfare_type_name}" khỏi hồ sơ?`)) return
    remove.mutate(
      { residentId: r.id, welfareId: w.id },
      {
        onSuccess: () => toast.success('Đã xoá diện chính sách.'),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Xoá thất bại'),
      },
    )
  }

  return (
    <>
      <Section title="Bảo hiểm y tế & hộ nghèo" accent="rose">
        <FieldGrid>
          <Field label="Số thẻ BHYT">{r.health_insurance_no}</Field>
          <Field label="Hạn thẻ BHYT">{r.health_insurance_expiry ? formatDateVN(r.health_insurance_expiry) : null}</Field>
          <Field label="Hộ nghèo / cận nghèo">
            {hh ? <Badge color={povertyColors[hh.poverty_status]}>{povertyLabels[hh.poverty_status]}</Badge> : 'Chưa thuộc hộ nào'}
          </Field>
        </FieldGrid>
      </Section>
      <Section
        title={`Diện chính sách / bảo trợ xã hội (${welfares.length})`}
        accent="indigo"
        actions={
          canUpdate ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(null)
                setOpen(true)
              }}
            >
              + Thêm diện
            </Button>
          ) : null
        }
      >
        {welfares.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa thuộc diện chính sách hay bảo trợ xã hội nào.</p>
        ) : (
          <div className="space-y-2.5">
            {welfares.map((w) => (
              <div key={w.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">{w.welfare_type_name}</span>
                    {w.level ? <Badge color="purple">{w.level}</Badge> : null}
                    <Badge color={w.is_active ? 'emerald' : 'slate'} dot>
                      {w.is_active ? 'Đang hưởng' : 'Hết hưởng'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Từ {formatDateVN(w.start_date)}
                    {w.end_date ? ` đến ${formatDateVN(w.end_date)}` : ''}
                    {w.decision_no ? ` · QĐ số ${w.decision_no}` : ''}
                  </p>
                  {w.note ? <p className="mt-0.5 text-xs text-slate-500">{w.note}</p> : null}
                </div>
                {canUpdate ? (
                  <div className="flex gap-1.5">
                    <ActionIconButton
                      icon="edit"
                      label="Sửa diện"
                      onClick={() => {
                        setEditing(w)
                        setOpen(true)
                      }}
                    />
                    <ActionIconButton icon="delete" label="Xoá diện" onClick={() => onDelete(w)} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Section>
      <WelfareFormModal residentId={r.id} editing={editing} open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function HouseholdTab({ r }: { r: Resident }) {
  const hh = r.current_household
  const residences = r.residences ?? []
  return (
    <>
      <Section title="Hộ gia đình hiện tại" accent="emerald">
        {hh ? (
          <FieldGrid>
            <Field label="Mã hộ">
              <Link to={`/households?open=${hh.household_id}`} className="font-mono text-primary-700 hover:underline">
                {hh.household_code}
              </Link>
            </Field>
            <Field label="Quan hệ với chủ hộ">{hh.relationship_name}</Field>
            <Field label="Chủ hộ">{hh.head_resident_name}</Field>
            <Field label="Ngày vào hộ">{formatDateVN(hh.joined_at)}</Field>
            <Field label="Đơn vị địa bàn">{hh.hamlet_name}</Field>
            <Field label="Diện hộ">
              <Badge color={povertyColors[hh.poverty_status]}>{povertyLabels[hh.poverty_status]}</Badge>
            </Field>
            <Field label="Địa chỉ" wide>
              {hh.address_detail}
            </Field>
          </FieldGrid>
        ) : (
          <p className="text-xs text-slate-500">Chưa là thành viên của hộ gia đình nào.</p>
        )}
      </Section>
      <Section title={`Đăng ký cư trú (${residences.length})`} accent="indigo">
        {residences.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có đăng ký cư trú.</p>
        ) : (
          <div className="space-y-2.5">
            {residences.map((x) => {
              const st = residenceBadge(x)
              return (
                <div key={x.id} className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge color={residenceTypeColors[x.residence_type]}>{residenceTypeLabels[x.residence_type]}</Badge>
                      <Badge color={st.color} dot>
                        {st.label}
                      </Badge>
                    </div>
                    <span className="text-xs font-medium text-slate-600">
                      {formatDateVN(x.start_date)} → {x.end_date ? formatDateVN(x.end_date) : 'Không thời hạn'}
                    </span>
                  </div>
                  <p className="mt-1.5 font-medium text-slate-800">
                    {x.hamlet_name} — {x.address_detail}
                  </p>
                  {x.reason ? <p className="mt-0.5 text-xs text-slate-500">{x.reason}</p> : null}
                </div>
              )
            })}
          </div>
        )}
      </Section>
    </>
  )
}

type CivilSummary = {
  id: string
  registration_type: string
  registration_no: string
  registered_date: string
  parties: { role: string; resident_id?: string; full_name: string }[]
}

const civilTypeLabels: Record<string, string> = {
  birth: 'Khai sinh',
  death: 'Khai tử',
  marriage: 'Kết hôn',
  marital_status: 'Xác nhận tình trạng hôn nhân',
  parent_child: 'Nhận cha, mẹ, con',
  guardianship: 'Giám hộ',
  civil_status_change: 'Thay đổi, cải chính hộ tịch',
}

const partyRoleLabels: Record<string, string> = {
  child: 'người con / người được khai sinh',
  father: 'cha',
  mother: 'mẹ',
  declarant: 'người đi đăng ký',
  deceased: 'người chết',
  husband: 'bên chồng',
  wife: 'bên vợ',
  requester: 'người được xác nhận',
  parent: 'người nhận cha/mẹ',
  guardian: 'người giám hộ',
  ward: 'người được giám hộ',
  subject: 'người được cải chính',
}

function TimelineItem({ date, badge, children }: { date: string; badge: ReactNode; children: ReactNode }) {
  return (
    <li className="relative border-l-2 border-slate-200 pb-4 pl-5 last:pb-0">
      <span className="absolute top-1 -left-[7px] size-3 rounded-full border-2 border-white bg-primary-500" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">{formatDateVN(date)}</span>
        {badge}
      </div>
      <div className="mt-1 text-slate-700">{children}</div>
    </li>
  )
}

function HistoryTab({ r }: { r: Resident }) {
  const canReadCivil = useAuthStore((s) => s.hasPermission('civil_registrations:read'))
  const { data: civil } = useQuery({
    queryKey: ['civil-registrations', 'by-resident', r.id],
    enabled: canReadCivil,
    queryFn: async () =>
      (await apiRequest<{ data: CivilSummary[] }>(`/civil-registrations?resident_id=${r.id}&page_size=100`)).data,
  })
  const changes = r.population_changes ?? []

  return (
    <>
      <Section title={`Biến động dân cư (${changes.length})`} accent="amber">
        {changes.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có biến động chuyển đến, chuyển đi, tách hay nhập hộ.</p>
        ) : (
          <ol className="pt-1">
            {changes.map((c) => (
              <TimelineItem key={c.id} date={c.effective_date} badge={<Badge color={changeTypeColors[c.change_type]}>{changeTypeLabels[c.change_type]}</Badge>}>
                {c.place ? (
                  <p>
                    {c.change_type === 'move_in' ? 'Chuyển đến từ' : c.change_type === 'move_out' ? 'Chuyển đi đến' : 'Nơi'}: {c.place}
                  </p>
                ) : null}
                {c.household_code ? <p className="text-xs text-slate-500">Hộ {c.household_code}</p> : null}
                {c.reference_no ? <p className="text-xs text-slate-500">Số hồ sơ: {c.reference_no}</p> : null}
                {c.note ? <p className="text-xs text-slate-500">{c.note}</p> : null}
              </TimelineItem>
            ))}
          </ol>
        )}
      </Section>
      {canReadCivil ? (
        <Section title={`Hộ tịch (${civil?.length ?? 0})`} accent="rose">
          {!civil || civil.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có việc hộ tịch nào liên quan.</p>
          ) : (
            <ol className="pt-1">
              {civil.map((c) => {
                const role = c.parties.find((p) => p.resident_id === r.id)?.role
                const others = c.parties.filter((p) => p.resident_id !== r.id).map((p) => p.full_name)
                return (
                  <TimelineItem key={c.id} date={c.registered_date} badge={<Badge color="purple">{civilTypeLabels[c.registration_type] ?? c.registration_type}</Badge>}>
                    <p>
                      Số {c.registration_no}
                      {role ? ` · với vai trò ${partyRoleLabels[role] ?? role}` : ''}
                    </p>
                    {others.length > 0 ? <p className="text-xs text-slate-500">Cùng: {others.join(', ')}</p> : null}
                  </TimelineItem>
                )
              })}
            </ol>
          )}
        </Section>
      ) : null}
    </>
  )
}
