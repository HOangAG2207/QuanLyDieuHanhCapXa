// Types of the Cư dân – Hộ gia đình module, mirroring the backend DTOs.

export type Gender = 'male' | 'female'
export type ResidentStatus = 'active' | 'deceased' | 'moved_out'
export type EducationLevel =
  | 'none'
  | 'primary'
  | 'lower_secondary'
  | 'upper_secondary'
  | 'vocational'
  | 'college'
  | 'university'
  | 'postgraduate'
export type MaritalStatus = 'single' | 'married' | 'divorced' | 'widowed'
export type MilitaryStatus =
  | 'not_applicable'
  | 'registered'
  | 'serving'
  | 'completed'
  | 'exempted'
  | 'deferred'

export type HouseholdStatus = 'active' | 'dissolved'
export type PovertyStatus = 'none' | 'near_poor' | 'poor'
export type ResidenceType = 'permanent' | 'temporary' | 'temporary_absence'
export type ResidenceStatus = 'active' | 'expired' | 'cancelled'
export type ChangeType = 'move_in' | 'move_out' | 'split_household' | 'merge_household'

export type ResidentHouseholdSummary = {
  household_id: string
  household_code: string
  hamlet_name: string
  address_detail: string
  head_resident_name?: string
  poverty_status: PovertyStatus
  status: HouseholdStatus
  relationship_name: string
  joined_at: string
}

export type ResidentResidenceSummary = {
  id: string
  residence_type: ResidenceType
  hamlet_name: string
  address_detail: string
  start_date: string
  end_date?: string
  status: ResidenceStatus
  reason?: string
}

export type ResidentChangeSummary = {
  id: string
  change_type: ChangeType
  effective_date: string
  place?: string
  reference_no?: string
  household_code?: string
  note?: string
}

export type ResidentWelfare = {
  id: string
  welfare_type_id: string
  welfare_type_name: string
  level?: string
  decision_no?: string
  start_date: string
  end_date?: string
  is_active: boolean
  note?: string
}

export type Resident = {
  id: string
  hamlet_id?: string
  hamlet_name?: string
  age: number

  full_name: string
  other_name?: string
  date_of_birth: string
  gender: Gender
  ethnicity_id?: string
  ethnicity_name?: string
  religion_id?: string
  religion_name?: string
  nationality: string
  birth_place?: string
  hometown?: string
  father_resident_id?: string
  father_name?: string
  mother_resident_id?: string
  mother_name?: string

  personal_id?: string
  id_issued_date?: string
  id_issued_place?: string
  phone?: string
  email?: string
  occupation?: string
  workplace?: string

  education_level?: EducationLevel
  qualification?: string
  school_id?: string
  school_name?: string
  class_name?: string

  marital_status: MaritalStatus
  military_status?: MilitaryStatus
  is_party_member: boolean
  party_joined_date?: string
  is_youth_union_member: boolean
  youth_union_joined_date?: string

  health_insurance_no?: string
  health_insurance_expiry?: string

  status: ResidentStatus
  date_of_death?: string
  note?: string

  current_household?: ResidentHouseholdSummary
  residences?: ResidentResidenceSummary[]
  welfares?: ResidentWelfare[]
  population_changes?: ResidentChangeSummary[]

  created_at: string
  updated_at: string
}

export type ResidentFilters = {
  search?: string
  hamletId?: string
  gender?: string
  status?: string
  educationLevel?: string
  maritalStatus?: string
  militaryStatus?: string
  welfareTypeId?: string
  isPartyMember?: string
  isYouthUnionMember?: string
  minAge?: number
  maxAge?: number
}

/** Body of POST/PUT /residents. Empty strings are sent as null. */
export type ResidentPayload = {
  hamlet_id: string | null
  full_name: string
  other_name: string | null
  date_of_birth: string
  gender: Gender
  ethnicity_id: string | null
  religion_id: string | null
  nationality: string
  birth_place: string | null
  hometown: string | null
  father_resident_id: string | null
  mother_resident_id: string | null
  personal_id: string | null
  id_issued_date: string | null
  id_issued_place: string | null
  phone: string | null
  email: string | null
  occupation: string | null
  workplace: string | null
  education_level: string | null
  qualification: string | null
  school_id: string | null
  class_name: string | null
  marital_status: MaritalStatus
  military_status: string | null
  is_party_member: boolean
  party_joined_date: string | null
  is_youth_union_member: boolean
  youth_union_joined_date: string | null
  health_insurance_no: string | null
  health_insurance_expiry: string | null
  status: ResidentStatus
  note: string | null
}

export type WelfareType = {
  id: string
  code: string
  name: string
  has_level: boolean
  sort_order: number
  is_active: boolean
}

export type WelfarePayload = {
  welfare_type_id: string
  level: string | null
  decision_no: string | null
  start_date: string
  end_date: string | null
  note: string | null
}

export type HouseholdMember = {
  id: string
  household_id: string
  resident_id: string
  resident_name: string
  personal_id?: string
  date_of_birth?: string
  gender?: Gender
  relationship_id: string
  relationship_name: string
  joined_at: string
  left_at?: string
  is_current: boolean
}

export type Household = {
  id: string
  household_code: string
  hamlet_id: string
  hamlet_name: string
  address_detail: string
  head_resident_id?: string
  head_resident_name?: string
  poverty_status: PovertyStatus
  poverty_year?: number
  status: HouseholdStatus
  note?: string
  member_count: number
  members?: HouseholdMember[]
  created_at: string
  updated_at: string
}

export type HouseholdPayload = {
  household_code: string
  hamlet_id: string
  address_detail: string
  head_resident_id: string | null
  poverty_status: PovertyStatus
  poverty_year: number | null
  status: HouseholdStatus
  note: string | null
}

export type Residence = {
  id: string
  resident_id: string
  resident_name: string
  personal_id?: string
  household_id?: string
  household_code?: string
  hamlet_id: string
  hamlet_name: string
  residence_type: ResidenceType
  address_detail: string
  start_date: string
  end_date?: string
  status: ResidenceStatus
  reason?: string
  created_at: string
  updated_at: string
}

export type ResidencePayload = {
  resident_id?: string
  household_id: string | null
  hamlet_id: string
  residence_type: ResidenceType
  address_detail: string
  start_date: string
  end_date: string | null
  status: ResidenceStatus
  reason: string | null
}

export type PopulationChange = {
  id: string
  resident_id: string
  resident_name: string
  personal_id?: string
  household_id?: string
  household_code?: string
  change_type: ChangeType
  effective_date: string
  place?: string
  reference_no?: string
  note?: string
  created_at: string
}

export type PopulationChangePayload = {
  resident_id?: string
  household_id: string | null
  change_type: ChangeType
  effective_date: string
  place: string | null
  reference_no: string | null
  note: string | null
}

export type CatalogOption = { id: string; code: string; name: string; is_active: boolean }

/** Quan hệ với chủ hộ. sort_order is omitted by the API when it is 0. */
export type RelationshipType = CatalogOption & { sort_order?: number }

/** Codes the household rules rely on: they cannot be deleted, re-coded or deactivated. */
export const SYSTEM_RELATIONSHIP_CODES = ['head', 'other']
