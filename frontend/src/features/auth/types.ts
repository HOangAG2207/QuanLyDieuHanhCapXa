export type HamletSummary = {
  id: string
  parent_id?: string
  level: number
  unit_type: string
  code: string
  name: string
}

export type UserProfile = {
  id: string
  username: string
  full_name: string
  email?: string
  phone?: string
  position?: string
  department_id?: string
  department_name?: string
  is_active: boolean
  last_login_at?: string
  roles: string[]
  permissions: string[]
  managed_hamlet_ids?: string[]
  managed_hamlets?: HamletSummary[]
}

export type AuthTokensResponse = {
  access_token: string
  refresh_token?: string
  token_type: string
  expires_in: number
  user: UserProfile
}

export type CaptchaResponse = {
  captcha_id: string
  image: string
}
