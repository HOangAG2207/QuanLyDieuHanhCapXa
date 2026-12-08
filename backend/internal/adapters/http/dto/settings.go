package dto

import "github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"

type BrandingSettingsResponse struct {
	SiteTitle       string `json:"site_title"`
	SiteSubtitle    string `json:"site_subtitle"`
	SiteDescription string `json:"site_description"`
	LoginBgMode     string `json:"login_bg_mode"`
	LoginBgImage    string `json:"login_bg_image"`
}

func ToBrandingSettingsResponse(s domain.BrandingSettings) BrandingSettingsResponse {
	return BrandingSettingsResponse{
		SiteTitle:       s.SiteTitle,
		SiteSubtitle:    s.SiteSubtitle,
		SiteDescription: s.SiteDescription,
		LoginBgMode:     s.LoginBgMode,
		LoginBgImage:    s.LoginBgImage,
	}
}

type UpdateBrandingRequest struct {
	SiteTitle       string `json:"site_title" binding:"required,min=2,max=200"`
	SiteSubtitle    string `json:"site_subtitle" binding:"required,min=2,max=200"`
	SiteDescription string `json:"site_description" binding:"max=1000"`
	LoginBgMode     string `json:"login_bg_mode" binding:"required,oneof=fixed custom"`
}
