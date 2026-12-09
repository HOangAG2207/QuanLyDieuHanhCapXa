package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// RoleHandler serves /api/v1/roles and /api/v1/permissions endpoints.
type RoleHandler struct {
	svc ports.RoleService
	hub *EventHub
}

// NewRoleHandler creates a RoleHandler.
func NewRoleHandler(svc ports.RoleService, hub *EventHub) *RoleHandler {
	return &RoleHandler{svc: svc, hub: hub}
}

func (h *RoleHandler) List(c *gin.Context) {
	roles, err := h.svc.List(c.Request.Context())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.RoleResponse, 0, len(roles))
	for _, r := range roles {
		out = append(out, dto.ToRoleResponse(r))
	}
	response.OK(c, out)
}

func (h *RoleHandler) ListPermissions(c *gin.Context) {
	perms, err := h.svc.ListPermissions(c.Request.Context())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.PermissionResponse, 0, len(perms))
	for _, p := range perms {
		out = append(out, dto.ToPermissionResponse(p))
	}
	response.OK(c, out)
}

func (h *RoleHandler) Create(c *gin.Context) {
	actor, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	var req dto.CreateRoleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_INPUT", "Dữ liệu vai trò không hợp lệ")
		return
	}

	role, err := h.svc.Create(c.Request.Context(), domain.CreateRoleInput{
		Code:          req.Code,
		Name:          req.Name,
		Description:   req.Description,
		PermissionIDs: req.PermissionIDs,
	}, actor.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	h.hub.Broadcast(SSEEvent{Type: "permissions_updated", RoleCode: role.Code})
	response.Created(c, dto.ToRoleResponse(role))
}

func (h *RoleHandler) Update(c *gin.Context) {
	actor, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Mã định danh vai trò không hợp lệ")
		return
	}

	var req dto.UpdateRoleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_INPUT", "Dữ liệu cập nhật vai trò không hợp lệ")
		return
	}

	role, err := h.svc.Update(c.Request.Context(), id, domain.UpdateRoleInput{
		Name:          req.Name,
		Description:   req.Description,
		PermissionIDs: req.PermissionIDs,
	}, actor.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	h.hub.Broadcast(SSEEvent{Type: "permissions_updated", RoleCode: role.Code})
	response.OK(c, dto.ToRoleResponse(role))
}

func (h *RoleHandler) Delete(c *gin.Context) {
	actor, ok := middleware.GetAuthClaims(c)
	if !ok {
		response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
		return
	}

	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "INVALID_ID", "Mã định danh vai trò không hợp lệ")
		return
	}

	if err := h.svc.Delete(c.Request.Context(), id, actor.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	h.hub.Broadcast(SSEEvent{Type: "permissions_updated"})
	c.Status(http.StatusNoContent)
}
