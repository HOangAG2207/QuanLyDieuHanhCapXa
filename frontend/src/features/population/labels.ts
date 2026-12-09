import type { BadgeColor } from '../../components/ui/Badge'
import type {
  ChangeType,
  EducationLevel,
  Gender,
  HouseholdStatus,
  MaritalStatus,
  MilitaryStatus,
  PovertyStatus,
  ResidenceStatus,
  ResidenceType,
  ResidentStatus,
} from './types'

export const genderLabels: Record<Gender, string> = { male: 'Nam', female: 'Nữ' }

export const residentStatusLabels: Record<ResidentStatus, string> = {
  active: 'Đang sinh sống',
  moved_out: 'Đã chuyển đi',
  deceased: 'Đã mất',
}
export const residentStatusColors: Record<ResidentStatus, BadgeColor> = {
  active: 'emerald',
  moved_out: 'amber',
  deceased: 'slate',
}

export const educationLabels: Record<EducationLevel, string> = {
  none: 'Chưa đi học',
  primary: 'Tiểu học',
  lower_secondary: 'Trung học cơ sở',
  upper_secondary: 'Trung học phổ thông',
  vocational: 'Trung cấp / Nghề',
  college: 'Cao đẳng',
  university: 'Đại học',
  postgraduate: 'Sau đại học',
}

export const maritalLabels: Record<MaritalStatus, string> = {
  single: 'Chưa kết hôn',
  married: 'Đã kết hôn',
  divorced: 'Đã ly hôn',
  widowed: 'Goá',
}

export const militaryLabels: Record<MilitaryStatus, string> = {
  not_applicable: 'Không thuộc diện',
  registered: 'Đã đăng ký NVQS',
  serving: 'Đang tại ngũ',
  completed: 'Đã hoàn thành NVQS',
  exempted: 'Miễn gọi nhập ngũ',
  deferred: 'Tạm hoãn gọi nhập ngũ',
}

export const householdStatusLabels: Record<HouseholdStatus, string> = {
  active: 'Đang hoạt động',
  dissolved: 'Đã giải thể',
}

export const povertyLabels: Record<PovertyStatus, string> = {
  none: 'Không',
  near_poor: 'Hộ cận nghèo',
  poor: 'Hộ nghèo',
}
export const povertyColors: Record<PovertyStatus, BadgeColor> = {
  none: 'slate',
  near_poor: 'amber',
  poor: 'red',
}

export const residenceTypeLabels: Record<ResidenceType, string> = {
  permanent: 'Thường trú',
  temporary: 'Tạm trú',
  temporary_absence: 'Tạm vắng',
}
export const residenceTypeColors: Record<ResidenceType, BadgeColor> = {
  permanent: 'indigo',
  temporary: 'sky',
  temporary_absence: 'purple',
}

export const changeTypeLabels: Record<ChangeType, string> = {
  move_in: 'Chuyển đến',
  move_out: 'Chuyển đi',
  split_household: 'Tách hộ',
  merge_household: 'Nhập hộ',
}
export const changeTypeColors: Record<ChangeType, BadgeColor> = {
  move_in: 'emerald',
  move_out: 'orange',
  split_household: 'sky',
  merge_household: 'indigo',
}

/** Days before expiry at which a temporary residence is flagged (matches the backend). */
export const EXPIRING_SOON_DAYS = 15

export function entries<K extends string>(labels: Record<K, string>): [K, string][] {
  return Object.entries(labels) as [K, string][]
}

/** Formats YYYY-MM-DD as dd/mm/yyyy. */
export function formatDateVN(iso?: string | null): string {
  if (!iso) return '—'
  const parts = iso.slice(0, 10).split('-')
  if (parts.length !== 3) return iso
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function daysUntil(iso: string): number | null {
  const parts = iso.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((Date.UTC(parts[0], parts[1] - 1, parts[2]) - today) / 86_400_000)
}

/** Status badge of a residence, flagging temporary registrations that expire soon. */
export function residenceBadge(r: {
  residence_type: ResidenceType
  status: ResidenceStatus
  end_date?: string
}): { label: string; color: BadgeColor } {
  if (r.status === 'cancelled') return { label: 'Đã huỷ', color: 'red' }
  if (r.status === 'expired') return { label: 'Hết hạn', color: 'amber' }
  if (r.residence_type !== 'permanent' && r.end_date) {
    const left = daysUntil(r.end_date)
    if (left !== null && left < 0) return { label: 'Quá hạn', color: 'amber' }
    if (left !== null && left <= EXPIRING_SOON_DAYS) {
      return { label: left === 0 ? 'Hết hạn hôm nay' : `Còn ${left} ngày`, color: 'orange' }
    }
  }
  return { label: 'Còn hiệu lực', color: 'emerald' }
}

/** Returns today's date as YYYY-MM-DD in local time. */
export function todayISO(): string {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** Turns blank strings into null for API payloads. */
export function nullable(v?: string | null): string | null {
  const t = v?.trim()
  return t ? t : null
}
