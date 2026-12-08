package domain

const (
	LoginBgModeFixed  = "fixed"
	LoginBgModeCustom = "custom"

	DefaultLoginBgImage = "/api/v1/storage/image/default-login-bg.svg"
	DefaultCompanyLogo  = "/api/v1/storage/image/default-company-logo.svg"

	SettingKeySiteTitle       = "site_title"
	SettingKeySiteSubtitle    = "site_subtitle"
	SettingKeySiteDescription = "site_description"
	SettingKeyLoginBgMode     = "login_bg_mode"
	SettingKeyLoginBgImage    = "login_bg_image"

	SettingKeyCommuneName    = "commune_name"
	SettingKeyCommuneAddress = "commune_address"
	SettingKeyCommunePhone   = "commune_phone"
	SettingKeyCommuneEmail   = "commune_email"

	SettingKeyCompanyName    = "company_name"
	SettingKeyCompanyHotline = "company_hotline"
	SettingKeyCompanyWebsite = "company_website"
	SettingKeyCompanyLogo    = "company_logo"
)

// BrandingSettings holds public site branding, commune contact, company info and login background settings.
type BrandingSettings struct {
	SiteTitle       string
	SiteSubtitle    string
	SiteDescription string
	LoginBgMode     string // fixed | custom
	LoginBgImage    string // URL path served from storage/image

	CommuneName    string
	CommuneAddress string
	CommunePhone   string
	CommuneEmail   string

	CompanyName    string
	CompanyHotline string
	CompanyWebsite string
	CompanyLogo    string
}

// UpdateBrandingInput holds fields editable by admin.
type UpdateBrandingInput struct {
	SiteTitle       string
	SiteSubtitle    string
	SiteDescription string
	LoginBgMode     string

	CommuneName    string
	CommuneAddress string
	CommunePhone   string
	CommuneEmail   string

	CompanyName    string
	CompanyHotline string
	CompanyWebsite string
}
