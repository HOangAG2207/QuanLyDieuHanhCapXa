package handlers

import (
	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

func (h *CatalogHandler) ListRelationshipTypes(c *gin.Context) {
	items, err := h.svc.ListRelationshipTypes(c.Request.Context(), c.Query("include_inactive") == "true")
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.CatalogItemResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToCatalogItemResponse(it))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateRelationshipType(c *gin.Context) {
	in, ok := bindRelationshipType(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.CreateRelationshipType(c.Request.Context(), in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "relationship_types"})
	response.Created(c, dto.ToCatalogItemResponse(created))
}

func (h *CatalogHandler) UpdateRelationshipType(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã quan hệ")
	if !ok {
		return
	}
	in, ok := bindRelationshipType(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateRelationshipType(c.Request.Context(), id, in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "relationship_types"})
	response.OK(c, dto.ToCatalogItemResponse(updated))
}

func (h *CatalogHandler) DeleteRelationshipType(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã quan hệ")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteRelationshipType(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "relationship_types"})
	response.OK(c, gin.H{"message": "Xoá quan hệ với chủ hộ thành công"})
}

func bindRelationshipType(c *gin.Context) (domain.CatalogItemInput, bool) {
	var req dto.RelationshipTypeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu quan hệ với chủ hộ không hợp lệ")
		return domain.CatalogItemInput{}, false
	}
	return domain.CatalogItemInput{
		Code:      req.Code,
		Name:      req.Name,
		SortOrder: req.SortOrder,
		IsActive:  req.IsActive == nil || *req.IsActive,
	}, true
}
