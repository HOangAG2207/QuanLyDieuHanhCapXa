package handlers

import (
	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

func (h *CatalogHandler) ListWelfareTypes(c *gin.Context) {
	items, err := h.svc.ListWelfareTypes(c.Request.Context(), c.Query("include_inactive") == "true")
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.WelfareTypeResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToWelfareTypeResponse(it))
	}
	response.OK(c, out)
}

func (h *CatalogHandler) CreateWelfareType(c *gin.Context) {
	in, ok := bindWelfareType(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.CreateWelfareType(c.Request.Context(), in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "welfare_types"})
	response.Created(c, dto.ToWelfareTypeResponse(created))
}

func (h *CatalogHandler) UpdateWelfareType(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã diện an sinh")
	if !ok {
		return
	}
	in, ok := bindWelfareType(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateWelfareType(c.Request.Context(), id, in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "welfare_types"})
	response.OK(c, dto.ToWelfareTypeResponse(updated))
}

func (h *CatalogHandler) DeleteWelfareType(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã diện an sinh")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeleteWelfareType(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "welfare_types"})
	response.OK(c, gin.H{"message": "Xoá diện an sinh thành công"})
}

func bindWelfareType(c *gin.Context) (domain.WelfareTypeInput, bool) {
	var req dto.WelfareTypeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu diện an sinh không hợp lệ")
		return domain.WelfareTypeInput{}, false
	}
	isActive := req.IsActive == nil || *req.IsActive
	return domain.WelfareTypeInput{
		Code:      req.Code,
		Name:      req.Name,
		HasLevel:  req.HasLevel,
		SortOrder: req.SortOrder,
		IsActive:  isActive,
	}, true
}
