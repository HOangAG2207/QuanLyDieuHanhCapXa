export type Hamlet = {
  id: string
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
