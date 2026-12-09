package handlers

import (
	"net/http"
	"time"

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
	var hamletID *uuid.UUID
	if raw := c.Query("hamlet_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "hamlet_id không hợp lệ")
			return
		}
		hamletID = &parsed
	}

	items, total, err := h.svc.List(c.Request.Context(), domain.HouseholdFilter{
		Search:   c.Query("search"),
		HamletID: hamletID,
		Status:   c.Query("status"),
		Page:     pg.Page,
		PageSize: pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.HouseholdResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToHouseholdResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *HouseholdHandler) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hộ gia đình không hợp lệ")
		return
	}

	item, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToHouseholdResponse(item))
}

func (h *HouseholdHandler) Create(c *gin.Context) {
	var req dto.HouseholdRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu hộ gia đình không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.Create(c.Request.Context(), domain.CreateHouseholdInput{
		HouseholdCode:  req.HouseholdCode,
		HamletID:       req.HamletID,
		AddressDetail:  req.AddressDetail,
		HeadResidentID: req.HeadResidentID,
		Status:         req.Status,
		Note:           req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	response.Created(c, dto.ToHouseholdResponse(created))
}

func (h *HouseholdHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hộ gia đình không hợp lệ")
		return
	}

	var req dto.HouseholdRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu hộ gia đình không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, domain.UpdateHouseholdInput{
		HouseholdCode:  req.HouseholdCode,
		HamletID:       req.HamletID,
		AddressDetail:  req.AddressDetail,
		HeadResidentID: req.HeadResidentID,
		Status:         req.Status,
		Note:           req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	response.OK(c, dto.ToHouseholdResponse(updated))
}

func (h *HouseholdHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hộ gia đình không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	response.OK(c, gin.H{"message": "Xoá hộ gia đình thành công"})
}

func (h *HouseholdHandler) AddMember(c *gin.Context) {
	householdID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hộ gia đình không hợp lệ")
		return
	}

	var req dto.AddHouseholdMemberRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu thành viên hộ không hợp lệ")
		return
	}
	joinedAt, err := time.Parse("2006-01-02", req.JoinedAt)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày vào hộ phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.AddMember(c.Request.Context(), householdID, domain.AddHouseholdMemberInput{
		ResidentID:     req.ResidentID,
		RelationshipID: req.RelationshipID,
		JoinedAt:       joinedAt,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	response.Created(c, dto.ToHouseholdResponse(updated))
}

func (h *HouseholdHandler) RemoveMember(c *gin.Context) {
	householdID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hộ gia đình không hợp lệ")
		return
	}
	memberID, err := uuid.Parse(c.Param("member_id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã thành viên không hợp lệ")
		return
	}

	leftAt := time.Now().UTC()
	if raw := c.Query("left_at"); raw != "" {
		parsed, err := time.Parse("2006-01-02", raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "left_at phải theo định dạng YYYY-MM-DD")
			return
		}
		leftAt = parsed
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.RemoveMember(c.Request.Context(), householdID, memberID, leftAt, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	response.OK(c, dto.ToHouseholdResponse(updated))
}
