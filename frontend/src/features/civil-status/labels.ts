import type { BadgeColor } from '../../components/ui/Badge'
import type { Gender, MaritalStatus, ResidentStatus } from '../population/types'
import type {
  ChangeKind,
  CivilRegistration,
  CivilType,
  GuardianshipType,
  PartyRole,
  RecognitionType,
} from './types'

export const civilTypeLabels: Record<CivilType, string> = {
  birth: 'Khai sinh',
  death: 'Khai tử',
  marriage: 'Kết hôn',
  marital_status: 'Xác nhận tình trạng hôn nhân',
  parent_child: 'Nhận cha, mẹ, con',
  guardianship: 'Giám hộ',
  civil_status_change: 'Thay đổi, cải chính hộ tịch',
}

/** Short names for tabs and badges. */
export const civilTypeShortLabels: Record<CivilType, string> = {
  birth: 'Khai sinh',
  death: 'Khai tử',
  marriage: 'Kết hôn',
  marital_status: 'XN hôn nhân',
  parent_child: 'Nhận cha, mẹ, con',
  guardianship: 'Giám hộ',
  civil_status_change: 'Thay đổi, cải chính',
}

export const civilTypeColors: Record<CivilType, BadgeColor> = {
  birth: 'emerald',
  death: 'slate',
  marriage: 'red',
  marital_status: 'orange',
  parent_child: 'sky',
  guardianship: 'indigo',
  civil_status_change: 'purple',
}

export const civilTypeHints: Record<CivilType, string> = {
  birth:
    'Nếu người được khai sinh chưa có hồ sơ, hệ thống tự tạo nhân khẩu mới (gắn cha, mẹ nếu đã liên kết). Sau đó hãy thêm trẻ vào hộ và đăng ký thường trú.',
  death:
    'Nhân khẩu liên kết chuyển sang “Đã mất”, các đăng ký cư trú còn hiệu lực bị huỷ và người đó rời khỏi hộ. Chủ hộ còn thành viên khác phải đổi chủ hộ trước.',
  marriage:
    'Kiểm tra tuổi kết hôn (nam từ đủ 20, nữ từ đủ 18 tuổi) và tình trạng hôn nhân hiện tại; nhân khẩu liên kết được cập nhật thành “Đã kết hôn”.',
  marital_status: 'Giấy xác nhận có giá trị 6 tháng kể từ ngày cấp nếu không nhập ngày hết hiệu lực.',
  parent_child: 'Hồ sơ nhân khẩu của người con được gắn cha hoặc mẹ theo nội dung nhận.',
  guardianship: 'Người giám hộ phải từ đủ 18 tuổi.',
  civil_status_change: 'Ghi nhận nội dung thay đổi, cải chính, bổ sung; hãy cập nhật hồ sơ nhân khẩu tương ứng nếu cần.',
}

export const partyRoleLabels: Record<PartyRole, string> = {
  child: 'Người con',
  father: 'Cha',
  mother: 'Mẹ',
  declarant: 'Người đi đăng ký',
  deceased: 'Người chết',
  husband: 'Bên chồng',
  wife: 'Bên vợ',
  requester: 'Người được xác nhận',
  parent: 'Người nhận cha/mẹ',
  guardian: 'Người giám hộ',
  ward: 'Người được giám hộ',
  subject: 'Người được thay đổi, cải chính',
}

export type PartySlot = {
  role: PartyRole
  label: string
  required: boolean
  /** Fixed gender of the person in this slot. */
  gender?: Gender
  /** Only residents with this status can be linked. */
  status?: ResidentStatus
  /** Ask for the relationship to the registered person. */
  relationship?: boolean
  hint?: string
}

/** Party slots per registration type, mirroring the backend rules (domain.CivilPartyRules). */
export const partySlots: Record<CivilType, PartySlot[]> = {
  birth: [
    {
      role: 'child',
      label: 'Người được khai sinh',
      required: true,
      hint: 'Để trống liên kết để hệ thống tạo hồ sơ nhân khẩu mới cho trẻ.',
    },
    { role: 'father', label: 'Cha', required: false, gender: 'male' },
    { role: 'mother', label: 'Mẹ', required: false, gender: 'female' },
    { role: 'declarant', label: 'Người đi khai sinh', required: true, relationship: true },
  ],
  death: [
    { role: 'deceased', label: 'Người chết', required: true, status: 'active' },
    { role: 'declarant', label: 'Người đi khai tử', required: true, relationship: true },
  ],
  marriage: [
    { role: 'husband', label: 'Bên chồng', required: true, gender: 'male', status: 'active' },
    { role: 'wife', label: 'Bên vợ', required: true, gender: 'female', status: 'active' },
  ],
  marital_status: [{ role: 'requester', label: 'Người được xác nhận', required: true, status: 'active' }],
  parent_child: [
    { role: 'parent', label: 'Người nhận cha/mẹ', required: true },
    { role: 'child', label: 'Người con', required: true },
    { role: 'declarant', label: 'Người đi đăng ký', required: false, relationship: true },
  ],
  guardianship: [
    { role: 'guardian', label: 'Người giám hộ', required: true, status: 'active' },
    { role: 'ward', label: 'Người được giám hộ', required: true },
  ],
  civil_status_change: [
    { role: 'subject', label: 'Người được thay đổi, cải chính', required: true },
    { role: 'declarant', label: 'Người yêu cầu', required: false, relationship: true },
  ],
}

export const recognitionLabels: Record<RecognitionType, string> = { father: 'Nhận cha', mother: 'Nhận mẹ' }
export const guardianshipLabels: Record<GuardianshipType, string> = {
  appointed: 'Giám hộ cử',
  legal: 'Giám hộ đương nhiên',
}
export const changeKindLabels: Record<ChangeKind, string> = {
  change: 'Thay đổi',
  correction: 'Cải chính',
  supplement: 'Bổ sung',
}
export const confirmedStatusLabels: Record<MaritalStatus, string> = {
  single: 'Chưa đăng ký kết hôn',
  married: 'Đang có vợ/chồng',
  divorced: 'Đã ly hôn',
  widowed: 'Vợ/chồng đã chết',
}

/** The person the registration is about (first slot of its type). */
export function mainParty(reg: CivilRegistration) {
  const role = partySlots[reg.registration_type]?.[0]?.role
  return reg.parties.find((p) => p.role === role)
}

/** Role label adjusted to the details (e.g. "Người nhận cha" for parent_child). */
export function roleLabel(reg: Pick<CivilRegistration, 'registration_type' | 'details'>, role: PartyRole): string {
  if (reg.registration_type === 'parent_child' && role === 'parent') {
    if (reg.details.recognition_type === 'father') return 'Cha (người nhận con)'
    if (reg.details.recognition_type === 'mother') return 'Mẹ (người nhận con)'
  }
  return partySlots[reg.registration_type]?.find((s) => s.role === role)?.label ?? partyRoleLabels[role] ?? role
}

/** One-line summary of the type-specific details, for list rows. */
export function detailSummary(reg: CivilRegistration): string | null {
  const d = reg.details
  switch (reg.registration_type) {
    case 'birth':
      return d.birth_place ? `Nơi sinh: ${d.birth_place}` : null
    case 'death':
      return d.death_place ? `Nơi chết: ${d.death_place}` : null
    case 'marital_status':
      return d.confirmed_status ? confirmedStatusLabels[d.confirmed_status] : null
    case 'parent_child':
      return d.recognition_type ? recognitionLabels[d.recognition_type] : null
    case 'guardianship':
      return d.guardianship_type ? guardianshipLabels[d.guardianship_type] : null
    case 'civil_status_change':
      return d.change_kind ? `${changeKindLabels[d.change_kind]}: ${d.changed_field ?? ''}` : null
    default:
      return null
  }
}
