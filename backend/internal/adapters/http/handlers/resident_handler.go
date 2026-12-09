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

// ResidentHandler serves /api/v1/residents endpoints (including /residents/:id/welfares).
type ResidentHandler struct {
	svc ports.ResidentService
	hub *EventHub
}

// NewResidentHandler creates a ResidentHandler.
func NewResidentHandler(svc ports.ResidentService, hub *EventHub) *ResidentHandler {
	return &ResidentHandler{svc: svc, hub: hub}
}

func (h *ResidentHandler) List(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	hamletID, err1 := queryUUID(c, "hamlet_id")
	welfareTypeID, err2 := queryUUID(c, "welfare_type_id")
	minAge, err3 := queryNonNegInt(c, "min_age")
	maxAge, err4 := queryNonNegInt(c, "max_age")
	isParty, err5 := queryBool(c, "is_party_member")
	isYouth, err6 := queryBool(c, "is_youth_union_member")
	if err := firstErr(err1, err2, err3, err4, err5, err6); err != nil {
		writeError(c, err)
		return
	}
	if minAge != nil && maxAge != nil && *minAge > *maxAge {
		badRequest(c, "Độ tuổi tối thiểu không được lớn hơn độ tuổi tối đa")
		return
	}

	items, total, err := h.svc.List(c.Request.Context(), domain.ResidentFilter{
		Search:             c.Query("search"),
		HamletID:           hamletID,
		Gender:             c.Query("gender"),
		Status:             c.Query("status"),
		EducationLevel:     c.Query("education_level"),
		MaritalStatus:      c.Query("marital_status"),
		MilitaryStatus:     c.Query("military_status"),
		WelfareTypeID:      welfareTypeID,
		IsPartyMember:      isParty,
		IsYouthUnionMember: isYouth,
		MinAge:             minAge,
		MaxAge:             maxAge,
		Page:               pg.Page,
		PageSize:           pg.PageSize,
	})
	if err != nil {
		writeError(c, err)
		return
	}
	out := make([]dto.ResidentResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToResidentResponse(item))
	}
	response.Paginated(c, out, response.Meta{Page: pg.Page, PageSize: pg.PageSize, Total: total})
}

func (h *ResidentHandler) GetByID(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	res, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		writeError(c, err)
		return
	}
	response.OK(c, dto.ToResidentResponse(res))
}

func (h *ResidentHandler) Create(c *gin.Context) {
	in, ok := bindResident(c)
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
	response.Created(c, dto.ToResidentResponse(created))
}

func (h *ResidentHandler) Update(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	in, ok := bindResident(c)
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
	response.OK(c, dto.ToResidentResponse(updated))
}

func (h *ResidentHandler) Delete(c *gin.Context) {
	id, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Xoá nhân khẩu thành công"})
}

func (h *ResidentHandler) AddWelfare(c *gin.Context) {
	residentID, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	in, ok := bindWelfare(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.AddWelfare(c.Request.Context(), residentID, in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.Created(c, dto.ToResidentWelfareResponse(created))
}

func (h *ResidentHandler) UpdateWelfare(c *gin.Context) {
	residentID, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	welfareID, ok := pathUUID(c, "welfare_id", "Mã diện an sinh")
	if !ok {
		return
	}
	in, ok := bindWelfare(c)
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdateWelfare(c.Request.Context(), residentID, welfareID, in, claims.UserID, c.ClientIP())
	if err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, dto.ToResidentWelfareResponse(updated))
}

func (h *ResidentHandler) RemoveWelfare(c *gin.Context) {
	residentID, ok := pathUUID(c, "id", "Mã nhân khẩu")
	if !ok {
		return
	}
	welfareID, ok := pathUUID(c, "welfare_id", "Mã diện an sinh")
	if !ok {
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.RemoveWelfare(c.Request.Context(), residentID, welfareID, claims.UserID, c.ClientIP()); err != nil {
		writeError(c, err)
		return
	}
	h.broadcast()
	response.OK(c, gin.H{"message": "Đã xoá diện an sinh"})
}

func (h *ResidentHandler) broadcast() {
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
}

func bindResident(c *gin.Context) (domain.ResidentInput, bool) {
	var req dto.ResidentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu nhân khẩu không hợp lệ")
		return domain.ResidentInput{}, false
	}
	in, err := req.ToInput()
	if err != nil {
		writeError(c, err)
		return domain.ResidentInput{}, false
	}
	return in, true
}

func bindWelfare(c *gin.Context) (domain.ResidentWelfareInput, bool) {
	var req dto.ResidentWelfareRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, "Dữ liệu diện an sinh không hợp lệ")
		return domain.ResidentWelfareInput{}, false
	}
	in, err := req.ToInput()
	if err != nil {
		writeError(c, err)
		return domain.ResidentWelfareInput{}, false
	}
	return in, true
}
