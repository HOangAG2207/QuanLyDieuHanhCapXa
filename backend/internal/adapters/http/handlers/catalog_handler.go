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

// CatalogHandler serves /api/v1/hamlets and /api/v1/catalogs/* endpoints.
type CatalogHandler struct {
	svc ports.CatalogService
	hub *EventHub
}

// NewCatalogHandler creates a CatalogHandler.
func NewCatalogHandler(svc ports.CatalogService, hub *EventHub) *CatalogHandler {
	return &CatalogHandler{svc: svc, hub: hub}
}

func (h *CatalogHandler) ListHamlets(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	var isActive *bool
	if raw := c.Query("is_active"); raw != "" {
		if b, err := strconv.ParseBool(raw); err == nil {
			isActive = &b
		}
	}
	var level *int
	if raw := c.Query("level"); raw != "" {
		if lv, err := strconv.Atoi(raw); err == nil && lv >= 1 {
			level = &lv
		}
	}
	var parentID *uuid.UUID
	if raw := c.Query("parent_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "parent_id không hợp lệ")
			return
		}
		parentID = &parsed
	}
	unscoped := false
	if raw := c.Query("unscoped"); raw == "true" {
		if claims, ok := middleware.GetAuthClaims(c); ok && (claims.HasRole("superAdmin") || claims.HasPermission("users:create") || claims.HasPermission("users:update")) {
			unscoped = true
		}
	}

	items, total, err := h.svc.ListHamlets(c.Request.Context(), domain.HamletFilter{
		Search:   c.Query("search"),
		Level:    level,
		ParentID: parentID,
		IsActive: isActive,
		Unscoped: unscoped,
		Page:     pg.Page,
		PageSize: pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.HamletResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToHamletResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *CatalogHandler) CreateHamlet(c *gin.Context) {
	var req dto.CreateHamletRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu thôn/tổ dân phố không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	created, err := h.svc.CreateHamlet(c.Request.Context(), domain.CreateHamletInput{
		ParentID:  req.ParentID,
		Level:     req.Level,
		UnitType:  req.UnitType,
		Code:      req.Code,
		Name:      req.Name,
		SortOrder: req.SortOrder,
		IsActive:  isActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "hamlets"})
	response.Created(c, dto.ToHamletResponse(created))
}

func (h *CatalogHandler) UpdateHamlet(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã thôn/tổ dân phố không hợp lệ")
		return
	}

	var req dto.UpdateHamletRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu thôn/tổ dân phố không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateHamlet(c.Request.Context(), id, domain.UpdateHamletInput{
		ParentID:  req.ParentID,
		Level:     req.Level,
		UnitType:  req.UnitType,
		Code:      req.Code,
		Name:      req.Name,
		SortOrder: req.SortOrder,
		IsActive:  req.IsActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "hamlets"})
	response.OK(c, dto.ToHamletResponse(updated))
}

func (h *CatalogHandler) DeleteHamlet(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã thôn/tổ dân phố không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteHamlet(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "hamlets"})
	response.OK(c, gin.H{"message": "Xoá đơn vị hành chính thành công"})
}

func (h *CatalogHandler) ListEthnicities(c *gin.Context) {
	includeInactive := c.Query("include_inactive") == "true"
	items, err := h.svc.ListEthnicities(c.Request.Context(), includeInactive)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToCatalogItemResponse(it))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateEthnicity(c *gin.Context) {
	var req dto.CatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu dân tộc không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	created, err := h.svc.CreateEthnicity(c.Request.Context(), domain.CatalogItemInput{
		Code: req.Code, Name: req.Name, IsActive: isActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "ethnicities"})
	response.Created(c, dto.ToCatalogItemResponse(created))
}

func (h *CatalogHandler) UpdateEthnicity(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã dân tộc không hợp lệ")
		return
	}
	var req dto.CatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu dân tộc không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	updated, err := h.svc.UpdateEthnicity(c.Request.Context(), id, domain.CatalogItemInput{
		Code: req.Code, Name: req.Name, IsActive: isActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "ethnicities"})
	response.OK(c, dto.ToCatalogItemResponse(updated))
}

func (h *CatalogHandler) DeleteEthnicity(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã dân tộc không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteEthnicity(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "ethnicities"})
	response.OK(c, gin.H{"message": "Xoá dân tộc thành công"})
}

func (h *CatalogHandler) ListReligions(c *gin.Context) {
	includeInactive := c.Query("include_inactive") == "true"
	items, err := h.svc.ListReligions(c.Request.Context(), includeInactive)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToCatalogItemResponse(it))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateReligion(c *gin.Context) {
	var req dto.CatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu tôn giáo không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	created, err := h.svc.CreateReligion(c.Request.Context(), domain.CatalogItemInput{
		Code: req.Code, Name: req.Name, IsActive: isActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "religions"})
	response.Created(c, dto.ToCatalogItemResponse(created))
}

func (h *CatalogHandler) UpdateReligion(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã tôn giáo không hợp lệ")
		return
	}
	var req dto.CatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu tôn giáo không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	updated, err := h.svc.UpdateReligion(c.Request.Context(), id, domain.CatalogItemInput{
		Code: req.Code, Name: req.Name, IsActive: isActive,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "religions"})
	response.OK(c, dto.ToCatalogItemResponse(updated))
}

func (h *CatalogHandler) DeleteReligion(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã tôn giáo không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteReligion(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "religions"})
	response.OK(c, gin.H{"message": "Xoá tôn giáo thành công"})
}

func (h *CatalogHandler) ListRelationshipTypes(c *gin.Context) {
	items, err := h.svc.ListRelationshipTypes(c.Request.Context())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToCatalogItemResponse(it))
	}
	response.OK(c, out)
}
