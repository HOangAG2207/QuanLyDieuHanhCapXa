import type { Gender, MaritalStatus } from '../population/types'

export type CivilType =
  | 'birth'
  | 'death'
  | 'marriage'
  | 'marital_status'
  | 'parent_child'
  | 'guardianship'
  | 'civil_status_change'

export type PartyRole =
  | 'child'
  | 'father'
  | 'mother'
  | 'declarant'
  | 'deceased'
  | 'husband'
  | 'wife'
  | 'requester'
  | 'parent'
  | 'guardian'
  | 'ward'
  | 'subject'

export type RecognitionType = 'father' | 'mother'
export type GuardianshipType = 'appointed' | 'legal'
export type ChangeKind = 'change' | 'correction' | 'supplement'

/** Type-specific fields; only those of the registration's own type are used. */
export type CivilDetails = {
  birth_place?: string | null
  death_date?: string | null
  death_place?: string | null
  death_cause?: string | null
  purpose?: string | null
  confirmed_status?: MaritalStatus | null
  valid_until?: string | null
  recognition_type?: RecognitionType | null
  guardianship_type?: GuardianshipType | null
  change_kind?: ChangeKind | null
  changed_field?: string | null
  old_value?: string | null
  new_value?: string | null
  reason?: string | null
}

export type CivilParty = {
  id: string
  role: PartyRole
  resident_id?: string
  full_name: string
  date_of_birth?: string
  gender?: Gender
  personal_id?: string
  ethnicity_id?: string
  ethnicity_name?: string
  nationality?: string
  address?: string
  relationship?: string
  created_resident: boolean
}

export type CivilRegistration = {
  id: string
  registration_type: CivilType
  registration_no: string
  book_no?: string
  registered_date: string
  hamlet_id?: string
  hamlet_name?: string
  signer_name?: string
  signer_position?: string
  note?: string
  details: CivilDetails
  parties: CivilParty[]
  created_at: string
  updated_at: string
}

export type CivilPartyPayload = {
  role: PartyRole
  resident_id: string | null
  full_name: string
  date_of_birth: string | null
  gender: Gender | null
  personal_id: string | null
  ethnicity_id: string | null
  nationality: string | null
  address: string | null
  relationship: string | null
}

export type CivilRegistrationPayload = {
  registration_type: CivilType
  registration_no: string
  book_no: string | null
  registered_date: string
  hamlet_id: string | null
  signer_name: string | null
  signer_position: string | null
  note: string | null
  details: CivilDetails
  parties: CivilPartyPayload[]
}

export type CivilFilters = {
  search?: string
  registrationType?: string
  hamletId?: string
  residentId?: string
  fromDate?: string
  toDate?: string
  page: number
  pageSize: number
}
