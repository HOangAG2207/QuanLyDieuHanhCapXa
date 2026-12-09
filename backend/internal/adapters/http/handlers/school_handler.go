package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/pagination"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

func (h *CatalogHandler) ListSchools(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))

	var hamletID *uuid.UUID
	if raw := c.Query("hamlet_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "hamlet_id không hợp lệ")
			return
		}
		hamletID = &parsed
	}

	var isActive *bool
	if raw := c.Query("is_active"); raw == "true" || raw == "false" {
		v := raw == "true"
		isActive = &v
	}

	items, total, err := h.svc.ListSchools(c.Request.Context(), domain.SchoolFilter{
		Search:      c.Query("search"),
		HamletID:    hamletID,
		SchoolLevel: c.Query("school_level"),
		SchoolType:  c.Query("school_type"),
		IsActive:    isActive,
		Page:        pg.Page,
		PageSize:    pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.SchoolResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToSchoolResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *CatalogHandler) CreateSchool(c *gin.Context) {
	var req dto.SchoolRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu trường học không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.CreateSchool(c.Request.Context(), domain.SchoolInput{
		HamletID:      req.HamletID,
		Code:          req.Code,
		Name:          req.Name,
		SchoolLevel:   req.SchoolLevel,
		SchoolType:    req.SchoolType,
		AddressDetail: req.AddressDetail,
		PrincipalName: req.PrincipalName,
		Phone:         req.Phone,
		Email:         req.Email,
		IsActive:      isActive,
		Note:          req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "schools"})
	response.Created(c, dto.ToSchoolResponse(created))
}

func (h *CatalogHandler) UpdateSchool(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã trường học không hợp lệ")
		return
	}
	var req dto.SchoolRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cập nhật trường học không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateSchool(c.Request.Context(), id, domain.SchoolInput{
		HamletID:      req.HamletID,
		Code:          req.Code,
		Name:          req.Name,
		SchoolLevel:   req.SchoolLevel,
		SchoolType:    req.SchoolType,
		AddressDetail: req.AddressDetail,
		PrincipalName: req.PrincipalName,
		Phone:         req.Phone,
		Email:         req.Email,
		IsActive:      isActive,
		Note:          req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "schools"})
	response.OK(c, dto.ToSchoolResponse(updated))
}

func (h *CatalogHandler) DeleteSchool(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã trường học không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteSchool(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "schools"})
	response.OK(c, gin.H{"deleted": true})
}

func (h *CatalogHandler) ListSchoolLevels(c *gin.Context) {
	includeInactive := c.Query("include_inactive") == "true"
	items, err := h.svc.ListSchoolLevels(c.Request.Context(), includeInactive)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToCatalogItemResponse(item))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateSchoolLevel(c *gin.Context) {
	var req dto.SchoolCatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cấp học không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.CreateSchoolLevel(c.Request.Context(), domain.CatalogItemInput{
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
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_levels"})
	response.Created(c, dto.ToCatalogItemResponse(created))
}

func (h *CatalogHandler) UpdateSchoolLevel(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã cấp học không hợp lệ")
		return
	}
	var req dto.SchoolCatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cập nhật cấp học không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateSchoolLevel(c.Request.Context(), id, domain.CatalogItemInput{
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
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_levels"})
	response.OK(c, dto.ToCatalogItemResponse(updated))
}

func (h *CatalogHandler) DeleteSchoolLevel(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã cấp học không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteSchoolLevel(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_levels"})
	response.OK(c, gin.H{"deleted": true})
}

func (h *CatalogHandler) ListSchoolTypes(c *gin.Context) {
	includeInactive := c.Query("include_inactive") == "true"
	items, err := h.svc.ListSchoolTypes(c.Request.Context(), includeInactive)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToCatalogItemResponse(item))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateSchoolType(c *gin.Context) {
	var req dto.SchoolCatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu loại hình trường không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.CreateSchoolType(c.Request.Context(), domain.CatalogItemInput{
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
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_types"})
	response.Created(c, dto.ToCatalogItemResponse(created))
}

func (h *CatalogHandler) UpdateSchoolType(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã loại hình trường không hợp lệ")
		return
	}
	var req dto.SchoolCatalogItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cập nhật loại hình trường không hợp lệ")
		return
	}
	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateSchoolType(c.Request.Context(), id, domain.CatalogItemInput{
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
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_types"})
	response.OK(c, dto.ToCatalogItemResponse(updated))
}

func (h *CatalogHandler) DeleteSchoolType(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã loại hình trường không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteSchoolType(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "school_types"})
	response.OK(c, gin.H{"deleted": true})
}
