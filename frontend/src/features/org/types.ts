import type { UserProfile } from '../auth/types'

export type PaginationMeta = {
  page: number
  page_size: number
  total: number
}

export type PaginatedResponse<T> = {
  data: T[]
  meta: PaginationMeta
}

export type Department = {
  id: string
  code: string
  name: string
  description?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type Permission = {
  id: string
  code: string
  resource: string
  action: string
  description?: string
}

export type Role = {
  id: string
  code: string
  name: string
  description?: string
  is_system: boolean
  permissions: Permission[]
}

export type OrgUser = UserProfile
