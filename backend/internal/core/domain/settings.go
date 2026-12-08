package domain

const (
	LoginBgModeFixed  = "fixed"
	LoginBgModeCustom = "custom"

	DefaultLoginBgImage = "/api/v1/storage/image/default-login-bg.svg"

	SettingKeySiteTitle       = "site_title"
	SettingKeySiteSubtitle    = "site_subtitle"
	SettingKeySiteDescription = "site_description"
	SettingKeyLoginBgMode     = "login_bg_mode"
	SettingKeyLoginBgImage    = "login_bg_image"
)

// BrandingSettings holds public site branding and login background settings.
type BrandingSettings struct {
	SiteTitle       string
	SiteSubtitle    string
	SiteDescription string
	LoginBgMode     string // fixed | custom
	LoginBgImage    string // URL path served from storage/image
}

// UpdateBrandingInput holds fields editable by admin.
type UpdateBrandingInput struct {
	SiteTitle       string
	SiteSubtitle    string
	SiteDescription string
	LoginBgMode     string
}
