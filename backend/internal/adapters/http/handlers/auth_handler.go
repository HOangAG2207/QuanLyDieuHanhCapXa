package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/captcha"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// AuthHandler serves authentication endpoints.
type AuthHandler struct {
	svc     ports.AuthService
	captcha *captcha.Store
}

// NewAuthHandler creates an AuthHandler.
func NewAuthHandler(svc ports.AuthService, captchaStore *captcha.Store) *AuthHandler {
	return &AuthHandler{svc: svc, captcha: captchaStore}
}

// Captcha handles GET /api/v1/auth/captcha.
func (h *AuthHandler) Captcha(c *gin.Context) {
	id, imgURI, err := h.captcha.Generate()
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể tạo mã kiểm tra")
		return
	}
	response.OK(c, dto.CaptchaResponse{
		CaptchaID: id,
		Image:     imgURI,
	})
}

// Login handles POST /api/v1/auth/login.
func (h *AuthHandler) Login(c *gin.Context) {
	var req dto.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Vui lòng nhập đầy đủ tên đăng nhập, mật khẩu và mã kiểm tra")
		return
	}

	if !h.captcha.Verify(req.CaptchaID, req.CaptchaCode) {
		response.Error(c, http.StatusBadRequest, "INVALID_CAPTCHA", "Mã kiểm tra không đúng hoặc đã hết hạn")
		return
	}

	tokens, err := h.svc.Login(c.Request.Context(), req.Username, req.Password, clientMeta(c))
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToAuthTokensResponse(tokens))
}

// Refresh handles POST /api/v1/auth/refresh.
func (h *AuthHandler) Refresh(c *gin.Context) {
	var req dto.RefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Thiếu refresh_token")
		return
	}

	tokens, err := h.svc.Refresh(c.Request.Context(), req.RefreshToken, clientMeta(c))
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToAuthTokensResponse(tokens))
}

// Logout handles POST /api/v1/auth/logout.
func (h *AuthHandler) Logout(c *gin.Context) {
	var req dto.LogoutRequest
	_ = c.ShouldBindJSON(&req)

	if err := h.svc.Logout(c.Request.Context(), req.RefreshToken, clientMeta(c)); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, gin.H{"message": "Đăng xuất thành công"})
}

// Me handles GET /api/v1/auth/me.
func (h *AuthHandler) Me(c *gin.Context) {
	claims, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	profile, err := h.svc.Me(c.Request.Context(), claims.UserID)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToUserProfileResponse(profile))
}

// UpdateMe handles PUT /api/v1/auth/me.
func (h *AuthHandler) UpdateMe(c *gin.Context) {
	claims, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	var req dto.UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Thông tin cá nhân không hợp lệ")
		return
	}

	profile, err := h.svc.UpdateProfile(c.Request.Context(), claims.UserID, domain.UpdateProfileInput{
		FullName: req.FullName,
		Email:    req.Email,
		Phone:    req.Phone,
		Position: req.Position,
	}, clientMeta(c))
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToUserProfileResponse(profile))
}

// ChangePassword handles PATCH /api/v1/auth/password.
func (h *AuthHandler) ChangePassword(c *gin.Context) {
	claims, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	var req dto.ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 8 ký tự)")
		return
	}

	if err := h.svc.ChangePassword(c.Request.Context(), claims.UserID, req.CurrentPassword, req.NewPassword, clientMeta(c)); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, gin.H{"message": "Đổi mật khẩu thành công"})
}

func clientMeta(c *gin.Context) domain.ClientMeta {
	return domain.ClientMeta{
		IPAddress: c.ClientIP(),
		UserAgent: c.Request.UserAgent(),
	}
}
