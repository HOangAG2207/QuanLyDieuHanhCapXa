export type Hamlet = {
  id: string
  parent_id?: string
  parent_name?: string
  level: number
  unit_type: string
  code: string
  name: string
  leader_name?: string
  leader_phone?: string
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

export type Gender = 'male' | 'female' | 'other'
export type ResidentStatus = 'active' | 'deceased' | 'moved_out'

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
  note?: string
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
