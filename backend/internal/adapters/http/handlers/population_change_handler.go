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

// PopulationChangeHandler serves /api/v1/population-changes endpoints.
type PopulationChangeHandler struct {
	svc ports.PopulationChangeService
	hub *EventHub
}

// NewPopulationChangeHandler creates a PopulationChangeHandler.
func NewPopulationChangeHandler(svc ports.PopulationChangeService, hub *EventHub) *PopulationChangeHandler {
	return &PopulationChangeHandler{svc: svc, hub: hub}
}

func (h *PopulationChangeHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	hamletID, err1 := queryUUID(c, "hamlet_id")
	residentID, err2 := queryUUID(c, "resident_id")
	fromDate, err3 := queryDate(c, "from_date")
	toDate, err4 := queryDate(c, "to_date")
	if err := firstErr(err1, err2, err3, err4); err != nil {
		writeError(c, err)
		return
	}
	items, total, err := h.svc.List(c.Request.Context(), domain.PopulationChangeFilter{
		Search:     c.Query("search"),
		HamletID:   hamletID,
		ResidentID: residentID,
		ChangeType: c.Query("change_type"),
		FromDate:   fromDate,
		ToDate:     toDate,
		Page:       pg.Page,
		PageSize:   pg.PageSize,
	})
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.PopulationChangeResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToPopulationChangeResponse(item))
	}
	response.Paginated(c, out, response.Meta{Page: pg.Page, PageSize: pg.PageSize, Total: total})
}

func (h *PopulationChangeHandler) Create(c *gin.Context) {
	in, ok := bindPopulationChange(c)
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
	response.Created(c, dto.ToPopulationChangeResponse(created))
}

func (h *PopulationChangeHandler) Update(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã biến động")
	if !ok {
		return
	}
	in, ok := bindPopulationChange(c)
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
	response.OK(c, dto.ToPopulationChangeResponse(updated))
}

func (h *PopulationChangeHandler) Delete(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã biến động")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Xoá biến động thành công"})
}

// Population changes alter resident status, residences and memberships, so every
// resident-related list is refreshed.
func (h *PopulationChangeHandler) broadcast() {
	for _, res := range []string{"population_changes", "residents", "residences", "households"} {
		h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: res})
	}
}

func bindPopulationChange(c *gin.Context) (domain.PopulationChangeInput, bool) {
	var req dto.PopulationChangeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu biến động không hợp lệ")
		return domain.PopulationChangeInput{}, false
	}
	in, err := req.ToInput()
	if err != nil {
		writeError(c, err)
		return domain.PopulationChangeInput{}, false
	}
	return in, true
}
