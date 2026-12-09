import type { Gender, Resident } from '../../population/types'
import type { PartySlot } from '../labels'
import type { CivilParty, CivilPartyPayload } from '../types'

/** Editable state of one party slot. */
export type PartyDraft = {
  enabled: boolean
  mode: 'linked' | 'manual'
  resident_id: string
  resident: Resident | null
  full_name: string
  date_of_birth: string
  gender: Gender | ''
  personal_id: string
  ethnicity_id: string
  nationality: string
  address: string
  relationship: string
}

export function emptyParty(slot: PartySlot): PartyDraft {
  return {
    enabled: slot.required,
    // A newborn (the only slot with a hint) usually has no resident record yet.
    mode: slot.hint ? 'manual' : 'linked',
    resident_id: '',
    resident: null,
    full_name: '',
    date_of_birth: '',
    gender: slot.gender ?? '',
    personal_id: '',
    ethnicity_id: '',
    nationality: 'Việt Nam',
    address: '',
    relationship: '',
  }
}

export function partyFromRecord(p: CivilParty): PartyDraft {
  return {
    enabled: true,
    mode: p.resident_id ? 'linked' : 'manual',
    resident_id: p.resident_id ?? '',
    resident: null,
    full_name: p.full_name,
    date_of_birth: p.date_of_birth ?? '',
    gender: p.gender ?? '',
    personal_id: p.personal_id ?? '',
    ethnicity_id: p.ethnicity_id ?? '',
    nationality: p.nationality ?? '',
    address: p.address ?? '',
    relationship: p.relationship ?? '',
  }
}

const trimOrNull = (v: string) => (v.trim() ? v.trim() : null)

/**
 * Converts a draft to the API shape. A linked party sends only the link (and relationship):
 * the backend fills the personal fields from the resident record.
 */
export function partyPayload(slot: PartySlot, d: PartyDraft): CivilPartyPayload {
  if (d.mode === 'linked') {
    return {
      role: slot.role,
      resident_id: d.resident_id,
      full_name: '',
      date_of_birth: null,
      gender: null,
      personal_id: null,
      ethnicity_id: null,
      nationality: null,
      address: null,
      relationship: slot.relationship ? trimOrNull(d.relationship) : null,
    }
  }
  return {
    role: slot.role,
    resident_id: null,
    full_name: d.full_name.trim(),
    date_of_birth: d.date_of_birth || null,
    gender: d.gender || null,
    personal_id: trimOrNull(d.personal_id),
    ethnicity_id: d.ethnicity_id || null,
    nationality: trimOrNull(d.nationality),
    address: trimOrNull(d.address),
    relationship: slot.relationship ? trimOrNull(d.relationship) : null,
  }
}

/** Client-side check of a slot; returns an error message or null. */
export function validateParty(slot: PartySlot, d: PartyDraft): string | null {
  if (!d.enabled) return null
  if (d.mode === 'linked') return d.resident_id ? null : `Vui lòng chọn nhân khẩu cho ${slot.label.toLowerCase()}`
  if (!d.full_name.trim()) return `Vui lòng nhập họ tên ${slot.label.toLowerCase()}`
  if (d.personal_id.trim() && !/^\d{12}$/.test(d.personal_id.trim()))
    return `Số định danh của ${slot.label.toLowerCase()} phải gồm đúng 12 chữ số`
  return null
}
