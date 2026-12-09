package handlers

import (
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

const maxBgFileSize = 5 << 20 // 5 MB

var allowedImageExt = map[string]bool{
	".jpg":  true,
	".jpeg": true,
	".png":  true,
	".webp": true,
}

// SettingsHandler serves public branding settings, admin branding updates,
// background image & company logo uploads, and static file serving from storage/.
type SettingsHandler struct {
	svc        ports.SettingsService
	imageDir   string
	companyDir string
	hub        *EventHub
}

// NewSettingsHandler creates a SettingsHandler.
func NewSettingsHandler(svc ports.SettingsService, storageDir string, hub *EventHub) *SettingsHandler {
	return &SettingsHandler{
		svc:        svc,
		imageDir:   filepath.Join(storageDir, "image"),
		companyDir: filepath.Join(storageDir, "company"),
		hub:        hub,
	}
}

// Public handles GET /api/v1/settings/public (no auth required).
func (h *SettingsHandler) Public(c *gin.Context) {
	settings, err := h.svc.GetBranding(c.Request.Context())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToBrandingSettingsResponse(settings))
}

// UpdateBranding handles PUT /api/v1/settings/branding (admin only).
func (h *SettingsHandler) UpdateBranding(c *gin.Context) {
	var req dto.UpdateBrandingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Thông tin cấu hình giao diện không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateBranding(c.Request.Context(), domain.UpdateBrandingInput{
		SiteTitle:       req.SiteTitle,
		SiteSubtitle:    req.SiteSubtitle,
		SiteDescription: req.SiteDescription,
		LoginBgMode:     req.LoginBgMode,
		CommuneName:     req.CommuneName,
		CommuneAddress:  req.CommuneAddress,
		CommunePhone:    req.CommunePhone,
		CommuneEmail:    req.CommuneEmail,
		CompanyName:     req.CompanyName,
		CompanyHotline:  req.CompanyHotline,
		CompanyWebsite:  req.CompanyWebsite,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "settings"})
	response.OK(c, dto.ToBrandingSettingsResponse(updated))
}

// UploadLoginBackground handles POST /api/v1/settings/login-background (admin only).
func (h *SettingsHandler) UploadLoginBackground(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Vui lòng chọn tệp ảnh tải lên")
		return
	}
	if file.Size <= 0 || file.Size > maxBgFileSize {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dung lượng ảnh phải lớn hơn 0 và không vượt quá 5MB")
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !allowedImageExt[ext] {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP")
		return
	}

	if err := os.MkdirAll(h.imageDir, 0o755); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể tạo thư mục lưu ảnh")
		return
	}

	id, err := uuid.NewV7()
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể tạo mã tệp ảnh")
		return
	}

	filename := fmt.Sprintf("login-bg-%s%s", id.String(), ext)
	dst := filepath.Join(h.imageDir, filename)
	if err := saveFileDirect(file, dst); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể lưu tệp ảnh lên máy chủ")
		return
	}

	imageURL := "/api/v1/storage/image/" + filename
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.SetLoginBackground(c.Request.Context(), imageURL, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "settings"})
	response.OK(c, dto.ToBrandingSettingsResponse(updated))
}

// UploadCompanyLogo handles POST /api/v1/settings/company-logo (admin only).
func (h *SettingsHandler) UploadCompanyLogo(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Vui lòng chọn tệp logo tải lên")
		return
	}
	if file.Size <= 0 || file.Size > maxBgFileSize {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dung lượng logo không vượt quá 5MB")
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !allowedImageExt[ext] && ext != ".svg" {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Chỉ hỗ trợ định dạng PNG, JPG, WebP hoặc SVG")
		return
	}

	if err := os.MkdirAll(h.companyDir, 0o755); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể tạo thư mục lưu logo")
		return
	}

	id, err := uuid.NewV7()
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể tạo mã tệp logo")
		return
	}

	filename := fmt.Sprintf("company-logo-%s%s", id.String(), ext)
	dst := filepath.Join(h.companyDir, filename)
	if err := saveFileDirect(file, dst); err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể lưu tệp logo lên máy chủ")
		return
	}

	logoURL := "/api/v1/storage/company/" + filename
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.SetCompanyLogo(c.Request.Context(), logoURL, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "settings"})
	response.OK(c, dto.ToBrandingSettingsResponse(updated))
}

// ServeImage handles GET /api/v1/storage/image/:filename (public).
func (h *SettingsHandler) ServeImage(c *gin.Context) {
	serveStaticFile(c, h.imageDir)
}

// ServeCompanyAsset handles GET /api/v1/storage/company/:filename (public).
func (h *SettingsHandler) ServeCompanyAsset(c *gin.Context) {
	serveStaticFile(c, h.companyDir)
}

func serveStaticFile(c *gin.Context, dir string) {
	cleanName := filepath.Base(c.Param("filename"))
	if cleanName == "." || cleanName == "/" || cleanName == "" || strings.Contains(cleanName, "..") {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Tên tệp không hợp lệ")
		return
	}

	fullPath := filepath.Join(dir, cleanName)
	info, err := os.Stat(fullPath)
	if err != nil || info.IsDir() {
		response.Error(c, http.StatusNotFound, "NOT_FOUND", "Không tìm thấy tệp ảnh")
		return
	}

	c.Header("Cache-Control", "public, max-age=86400")
	c.File(fullPath)
}

// saveFileDirect writes an uploaded multipart file without calling os.Chmod on
// the parent directory (Gin v1.12's SaveUploadedFile calls os.Chmod on dir,
// which fails with EPERM on Docker bind mounts owned by root).
func saveFileDirect(file *multipart.FileHeader, dst string) error {
	src, err := file.Open()
	if err != nil {
		return err
	}
	defer func() { _ = src.Close() }()

	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer func() { _ = out.Close() }()

	_, err = io.Copy(out, src)
	return err
}
