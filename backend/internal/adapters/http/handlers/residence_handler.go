package handlers

import (
	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/pagination"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// ResidenceHandler serves /api/v1/residences endpoints.
type ResidenceHandler struct {
	svc ports.ResidenceService
	hub *EventHub
}

// NewResidenceHandler creates a ResidenceHandler.
func NewResidenceHandler(svc ports.ResidenceService, hub *EventHub) *ResidenceHandler {
	return &ResidenceHandler{svc: svc, hub: hub}
}

func (h *ResidenceHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	hamletID, err1 := queryUUID(c, "hamlet_id")
	residentID, err2 := queryUUID(c, "resident_id")
	if err := firstErr(err1, err2); err != nil {
		writeError(c, err)
		return
	}
	items, total, err := h.svc.List(c.Request.Context(), domain.ResidenceFilter{
		Search:        c.Query("search"),
		HamletID:      hamletID,
		ResidentID:    residentID,
		ResidenceType: c.Query("residence_type"),
		Status:        c.Query("status"),
		Page:          pg.Page,
		PageSize:      pg.PageSize,
	})
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.ResidenceResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToResidenceResponse(item))
	}
	response.Paginated(c, out, response.Meta{Page: pg.Page, PageSize: pg.PageSize, Total: total})
}

func (h *ResidenceHandler) Create(c *gin.Context) {
	in, ok := bindResidence(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.Create(c.Request.Context(), in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.Created(c, dto.ToResidenceResponse(created))
}

func (h *ResidenceHandler) Update(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã đăng ký cư trú")
	if !ok {
		return
	}
	in, ok := bindResidence(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, dto.ToResidenceResponse(updated))
}

func (h *ResidenceHandler) Delete(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã đăng ký cư trú")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Xoá đăng ký cư trú thành công"})
}

func (h *ResidenceHandler) broadcast() {
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residences"})
}

func bindResidence(c *gin.Context) (domain.ResidenceInput, bool) {
	var req dto.ResidenceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu đăng ký cư trú không hợp lệ")
		return domain.ResidenceInput{}, false
	}
	in, err := req.ToInput()
	if err != nil {
		writeError(c, err)
		return domain.ResidenceInput{}, false
	}
	return in, true
}
