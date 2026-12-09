package handlers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/pagination"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// UserHandler serves /api/v1/users endpoints.
type UserHandler struct {
	svc ports.UserService
	hub *EventHub
}

// NewUserHandler creates a UserHandler.
func NewUserHandler(svc ports.UserService, hub *EventHub) *UserHandler {
	return &UserHandler{svc: svc, hub: hub}
}

func (h *UserHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))

	var deptID *uuid.UUID
	if raw := c.Query("department_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "department_id không hợp lệ")
			return
		}
		deptID = &parsed
	}

	var isActive *bool
	if raw := c.Query("is_active"); raw != "" {
		if b, err := strconv.ParseBool(raw); err == nil {
			isActive = &b
		}
	}

	items, total, err := h.svc.List(c.Request.Context(), domain.UserFilter{
		Search:       c.Query("search"),
		DepartmentID: deptID,
		IsActive:     isActive,
		Page:         pg.Page,
		PageSize:     pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.UserProfileResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToUserProfileResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *UserHandler) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã người dùng không hợp lệ")
		return
	}

	user, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToUserProfileResponse(user))
}

func (h *UserHandler) Create(c *gin.Context) {
	var req dto.CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu người dùng không hợp lệ (mật khẩu tối thiểu 8 ký tự)")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	created, err := h.svc.Create(c.Request.Context(), domain.CreateUserInput{
		Username:         req.Username,
		Password:         req.Password,
		FullName:         req.FullName,
		Email:            req.Email,
		Phone:            req.Phone,
		Position:         req.Position,
		DepartmentID:     req.DepartmentID,
		IsActive:         isActive,
		RoleIDs:          req.RoleIDs,
		ManagedHamletIDs: req.ManagedHamletIDs,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.Created(c, dto.ToUserProfileResponse(created))
}

func (h *UserHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã người dùng không hợp lệ")
		return
	}

	var req dto.UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cập nhật người dùng không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, domain.UpdateUserInput{
		FullName:         req.FullName,
		Email:            req.Email,
		Phone:            req.Phone,
		Position:         req.Position,
		DepartmentID:     req.DepartmentID,
		IsActive:         req.IsActive,
		RoleIDs:          req.RoleIDs,
		ManagedHamletIDs: req.ManagedHamletIDs,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "permissions_updated", UserID: id.String()})
	response.OK(c, dto.ToUserProfileResponse(updated))
}

func (h *UserHandler) ResetPassword(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã người dùng không hợp lệ")
		return
	}

	var req dto.ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mật khẩu mới phải có tối thiểu 8 ký tự")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.ResetPassword(c.Request.Context(), id, req.NewPassword, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, gin.H{"message": "Đặt lại mật khẩu thành công"})
}

func (h *UserHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã người dùng không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "permissions_updated", UserID: id.String()})
	response.OK(c, gin.H{"message": "Xoá người dùng thành công"})
}
