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

// CivilRegistrationHandler serves /api/v1/civil-registrations endpoints.
type CivilRegistrationHandler struct {
	svc ports.CivilRegistrationService
	hub *EventHub
}

// NewCivilRegistrationHandler creates a CivilRegistrationHandler.
func NewCivilRegistrationHandler(svc ports.CivilRegistrationService, hub *EventHub) *CivilRegistrationHandler {
	return &CivilRegistrationHandler{svc: svc, hub: hub}
}

func (h *CivilRegistrationHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	hamletID, err1 := queryUUID(c, "hamlet_id")
	residentID, err2 := queryUUID(c, "resident_id")
	fromDate, err3 := queryDate(c, "from_date")
	toDate, err4 := queryDate(c, "to_date")
	if err := firstErr(err1, err2, err3, err4); err != nil {
		writeError(c, err)
		return
	}
	regType := c.Query("registration_type")
	if regType != "" && !domain.IsValidCivilType(regType) {
		badRequest(c, "Loại việc hộ tịch không hợp lệ")
		return
	}
	items, total, err := h.svc.List(c.Request.Context(), domain.CivilRegistrationFilter{
		Search:           c.Query("search"),
		RegistrationType: regType,
		HamletID:         hamletID,
		ResidentID:       residentID,
		FromDate:         fromDate,
		ToDate:           toDate,
		Page:             pg.Page,
		PageSize:         pg.PageSize,
	})
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.CivilRegistrationResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToCivilRegistrationResponse(item))
	}
	response.Paginated(c, out, response.Meta{Page: pg.Page, PageSize: pg.PageSize, Total: total})
}

func (h *CivilRegistrationHandler) Get(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã đăng ký hộ tịch")
	if !ok {
		return
	}
	reg, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		writeError(c, err)
		return
	}
	response.OK(c, dto.ToCivilRegistrationResponse(reg))
}

func (h *CivilRegistrationHandler) Create(c *gin.Context) {
	in, ok := bindCivilRegistration(c)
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
	response.Created(c, dto.ToCivilRegistrationResponse(created))
}

func (h *CivilRegistrationHandler) Update(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã đăng ký hộ tịch")
	if !ok {
		return
	}
	in, ok := bindCivilRegistration(c)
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
	response.OK(c, dto.ToCivilRegistrationResponse(updated))
}

func (h *CivilRegistrationHandler) Delete(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã đăng ký hộ tịch")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Xoá đăng ký hộ tịch thành công"})
}

// Registrations change resident records (khai sinh, khai tử, kết hôn, nhận cha mẹ con),
// so resident-related lists are refreshed too.
func (h *CivilRegistrationHandler) broadcast() {
	for _, res := range []string{"civil_registrations", "residents", "residences", "households", "dashboard"} {
		h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: res})
	}
}

func bindCivilRegistration(c *gin.Context) (domain.CivilRegistrationInput, bool) {
	var req dto.CivilRegistrationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu đăng ký hộ tịch không hợp lệ")
		return domain.CivilRegistrationInput{}, false
	}
	in, err := req.ToInput()
	if err != nil {
		writeError(c, err)
		return domain.CivilRegistrationInput{}, false
	}
	return in, true
}
