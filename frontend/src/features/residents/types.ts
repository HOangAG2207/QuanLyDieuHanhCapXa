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
  /** Number of direct child units; returned by list queries. */
  child_count?: number
  /** false when the unit is shown only as context (an ancestor of the user's units). */
  in_scope?: boolean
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
