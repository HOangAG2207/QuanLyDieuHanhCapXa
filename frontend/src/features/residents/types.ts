export type Hamlet = {
  id: string
  parent_id?: string
  parent_name?: string
  level: number
  unit_type: string
  code: string
  name: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export type CatalogItem = {
  id: string
  code: string
  name: string
  sort_order?: number
  is_active: boolean
}

export type SchoolLevel = string
export type SchoolType = string

export type School = {
  id: string
  hamlet_id?: string
  hamlet_name?: string
  code: string
  name: string
  school_level: SchoolLevel
  school_type: SchoolType
  address_detail?: string
  principal_name?: string
  phone?: string
  email?: string
  is_active: boolean
  note?: string
  created_at: string
  updated_at: string
}

export type Gender = 'male' | 'female'
export type ResidentStatus = 'active' | 'deceased' | 'moved_out'

export type ResidentHouseholdSummary = {
  household_id: string
  household_code: string
  hamlet_name: string
  address_detail: string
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

export type ResidentVitalEventSummary = {
  id: string
  change_type: 'birth' | 'death'
  effective_date: string
  reference_no?: string
  household_code?: string
  note?: string
}

export type Resident = {
  id: string
  hamlet_id?: string
  hamlet_name?: string
  personal_id?: string
  full_name: string
  date_of_birth: string // YYYY-MM-DD
  gender: Gender
  ethnicity_id?: string
  ethnicity_name?: string
  religion_id?: string
  religion_name?: string
  hometown?: string
  phone?: string
  occupation?: string
  status: ResidentStatus
  father_resident_id?: string
  father_name?: string
  mother_resident_id?: string
  mother_name?: string
  date_of_death?: string
  note?: string
  current_household?: ResidentHouseholdSummary
  residences?: ResidentResidenceSummary[]
  vital_events?: ResidentVitalEventSummary[]
  created_at: string
  updated_at: string
}

export type HouseholdStatus = 'active' | 'dissolved'

export type HouseholdMember = {
  id: string
  household_id: string
  resident_id: string
  resident_name: string
  personal_id?: string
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
  status: HouseholdStatus
  note?: string
  member_count: number
  members?: HouseholdMember[]
  created_at: string
  updated_at: string
}

export type ResidenceType = 'permanent' | 'temporary' | 'temporary_absence'
export type ResidenceStatus = 'active' | 'expired' | 'cancelled'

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

export type ChangeType =
  | 'birth'
  | 'death'
  | 'move_in'
  | 'move_out'
  | 'split_household'
  | 'merge_household'

export type PopulationChange = {
  id: string
  resident_id: string
  resident_name: string
  personal_id?: string
  household_id?: string
  household_code?: string
  change_type: ChangeType
  effective_date: string
  reference_no?: string
  note?: string
  created_at: string
}
