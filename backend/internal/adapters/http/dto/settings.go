package dto

import "github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"

type BrandingSettingsResponse struct {
	SiteTitle       string `json:"site_title"`
	SiteSubtitle    string `json:"site_subtitle"`
	SiteDescription string `json:"site_description"`
	LoginBgMode     string `json:"login_bg_mode"`
	LoginBgImage    string `json:"login_bg_image"`
	CommuneName     string `json:"commune_name"`
	CommuneAddress  string `json:"commune_address"`
	CommunePhone    string `json:"commune_phone"`
	CommuneEmail    string `json:"commune_email"`
	CompanyName     string `json:"company_name"`
	CompanyHotline  string `json:"company_hotline"`
	CompanyWebsite  string `json:"company_website"`
	CompanyLogo     string `json:"company_logo"`
}

func ToBrandingSettingsResponse(s domain.BrandingSettings) BrandingSettingsResponse {
	return BrandingSettingsResponse{
		SiteTitle:       s.SiteTitle,
		SiteSubtitle:    s.SiteSubtitle,
		SiteDescription: s.SiteDescription,
		LoginBgMode:     s.LoginBgMode,
		LoginBgImage:    s.LoginBgImage,
		CommuneName:     s.CommuneName,
		CommuneAddress:  s.CommuneAddress,
		CommunePhone:    s.CommunePhone,
		CommuneEmail:    s.CommuneEmail,
		CompanyName:     s.CompanyName,
		CompanyHotline:  s.CompanyHotline,
		CompanyWebsite:  s.CompanyWebsite,
		CompanyLogo:     s.CompanyLogo,
	}
}

type UpdateBrandingRequest struct {
	SiteTitle       string `json:"site_title" binding:"required,min=2,max=200"`
	SiteSubtitle    string `json:"site_subtitle" binding:"required,min=2,max=200"`
	SiteDescription string `json:"site_description" binding:"max=1000"`
	LoginBgMode     string `json:"login_bg_mode" binding:"required,oneof=fixed custom"`
	CommuneName     string `json:"commune_name" binding:"max=200"`
	CommuneAddress  string `json:"commune_address" binding:"max=300"`
	CommunePhone    string `json:"commune_phone" binding:"max=50"`
	CommuneEmail    string `json:"commune_email" binding:"max=200"`
	CompanyName     string `json:"company_name" binding:"max=200"`
	CompanyHotline  string `json:"company_hotline" binding:"max=50"`
	CompanyWebsite  string `json:"company_website" binding:"max=200"`
}
