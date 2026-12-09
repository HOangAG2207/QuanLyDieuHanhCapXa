export type HealthStatus = {
  status: 'up' | 'down'
  database: 'up' | 'down'
}

export type DashboardStats = {
  total_residents: number
  total_households: number
  total_hamlets: number
  total_users: number
  permanent_residences: number
  temporary_residences: number
  temporary_absences: number
  expiring_temporary_residences: number
  birth_records: number
  death_records: number
  marriage_records: number
}

export type AuditLogItem = {
  id: string
  actor_id?: string
  actor_username?: string
  actor_full_name?: string
  action: string
  resource_type: string
  resource_id?: string
  ip_address?: string
  created_at: string
}

export type LoginBgMode = 'fixed' | 'custom'

export type BrandingSettings = {
  site_title: string
  site_subtitle: string
  site_description: string
  login_bg_mode: LoginBgMode
  login_bg_image: string
  commune_name: string
  commune_address: string
  commune_phone: string
  commune_email: string
  company_name: string
  company_hotline: string
  company_website: string
  company_logo: string
}
