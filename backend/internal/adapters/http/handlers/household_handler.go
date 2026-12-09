package handlers

import (
	"time"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/pagination"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// HouseholdHandler serves /api/v1/households endpoints.
type HouseholdHandler struct {
	svc ports.HouseholdService
	hub *EventHub
}

// NewHouseholdHandler creates a HouseholdHandler.
func NewHouseholdHandler(svc ports.HouseholdService, hub *EventHub) *HouseholdHandler {
	return &HouseholdHandler{svc: svc, hub: hub}
}

func (h *HouseholdHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	hamletID, err := queryUUID(c, "hamlet_id")
	if err != nil {
		writeError(c, err)
		return
	}
	items, total, err := h.svc.List(c.Request.Context(), domain.HouseholdFilter{
		Search:        c.Query("search"),
		HamletID:      hamletID,
		Status:        c.Query("status"),
		PovertyStatus: c.Query("poverty_status"),
		Page:          pg.Page,
		PageSize:      pg.PageSize,
	})
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.HouseholdResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToHouseholdResponse(item))
	}
	response.Paginated(c, out, response.Meta{Page: pg.Page, PageSize: pg.PageSize, Total: total})
}

func (h *HouseholdHandler) GetByID(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã hộ")
	if !ok {
		return
	}
	hh, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		writeError(c, err)
		return
	}
	response.OK(c, dto.ToHouseholdResponse(hh))
}

func (h *HouseholdHandler) Create(c *gin.Context) {
	var req dto.HouseholdRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu hộ gia đình không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.Create(c.Request.Context(), req.ToInput(), claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.Created(c, dto.ToHouseholdResponse(created))
}

func (h *HouseholdHandler) Update(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã hộ")
	if !ok {
		return
	}
	var req dto.HouseholdRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu hộ gia đình không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, req.ToInput(), claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, dto.ToHouseholdResponse(updated))
}

func (h *HouseholdHandler) Delete(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã hộ")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Xoá hộ gia đình thành công"})
}

func (h *HouseholdHandler) AddMember(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã hộ")
	if !ok {
		return
	}
	var req dto.AddHouseholdMemberRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu thành viên không hợp lệ")
		return
	}
	joinedAt, err := dto.ParseDate(req.JoinedAt)
	if err != nil {
		writeError(c, err)
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	hh, err := h.svc.AddMember(c.Request.Context(), id, domain.AddHouseholdMemberInput{
		ResidentID:     req.ResidentID,
		RelationshipID: req.RelationshipID,
		JoinedAt:       joinedAt,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, dto.ToHouseholdResponse(hh))
}

// RemoveMember ends a membership. Optional query left_at=YYYY-MM-DD (defaults to today).
func (h *HouseholdHandler) RemoveMember(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã hộ")
	if !ok {
		return
	}
	memberID, ok := pathUUID(c, "member_id", "Mã thành viên")
	if !ok {
		return
	}
	leftAt, err := queryDate(c, "left_at")
	if err != nil {
		writeError(c, err)
		return
	}
	var at time.Time
	if leftAt != nil {
		at = *leftAt
	}
	claims, _ := middleware.GetAuthClaims(c)
	hh, err := h.svc.RemoveMember(c.Request.Context(), id, memberID, at, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, dto.ToHouseholdResponse(hh))
}

func (h *HouseholdHandler) broadcast() {
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
}
