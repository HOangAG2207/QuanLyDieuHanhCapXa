package handlers

import (
	"net/http"
	"strconv"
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

// ResidentHandler serves /api/v1/residents endpoints.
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
	var hamletID *uuid.UUID
	if raw := c.Query("hamlet_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "hamlet_id không hợp lệ")
			return
		}
		hamletID = &parsed
	}
	var minAge, maxAge *int
	if raw := c.Query("min_age"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed < 0 {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "min_age phải là số nguyên không âm")
			return
		}
		minAge = &parsed
	}
	if raw := c.Query("max_age"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed < 0 {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "max_age phải là số nguyên không âm")
			return
		}
		maxAge = &parsed
	}
	if minAge != nil && maxAge != nil && *minAge > *maxAge {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Độ tuổi tối thiểu không được lớn hơn độ tuổi tối đa")
		return
	}
	vitalEvent := c.Query("vital_event")
	if vitalEvent != "" && vitalEvent != domain.ChangeTypeBirth && vitalEvent != domain.ChangeTypeDeath {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "vital_event chỉ nhận giá trị birth hoặc death")
		return
	}
	items, total, err := h.svc.List(c.Request.Context(), domain.ResidentFilter{
		Search:     c.Query("search"),
		HamletID:   hamletID,
		Gender:     c.Query("gender"),
		Status:     c.Query("status"),
		VitalEvent: vitalEvent,
		MinAge:     minAge,
		MaxAge:     maxAge,
		Page:       pg.Page,
		PageSize:   pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.ResidentResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToResidentResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *ResidentHandler) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã nhân khẩu không hợp lệ")
		return
	}

	res, err := h.svc.GetByID(c.Request.Context(), id)
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToResidentResponse(res))
}

func (h *ResidentHandler) Create(c *gin.Context) {
	var req dto.ResidentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu nhân khẩu không hợp lệ")
		return
	}
	dob, err := time.Parse("2006-01-02", req.DateOfBirth)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày sinh phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.Create(c.Request.Context(), domain.CreateResidentInput{
		HamletID:    req.HamletID,
		PersonalID:  req.PersonalID,
		FullName:    req.FullName,
		DateOfBirth: dob,
		Gender:      req.Gender,
		EthnicityID: req.EthnicityID,
		ReligionID:  req.ReligionID,
		Hometown:    req.Hometown,
		Phone:       req.Phone,
		Occupation:       req.Occupation,
		Status:           req.Status,
		FatherResidentID: req.FatherResidentID,
		MotherResidentID: req.MotherResidentID,
		Note:             req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	response.Created(c, dto.ToResidentResponse(created))
}

func (h *ResidentHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã nhân khẩu không hợp lệ")
		return
	}

	var req dto.ResidentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu nhân khẩu không hợp lệ")
		return
	}
	dob, err := time.Parse("2006-01-02", req.DateOfBirth)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày sinh phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, domain.UpdateResidentInput{
		HamletID:    req.HamletID,
		PersonalID:  req.PersonalID,
		FullName:    req.FullName,
		DateOfBirth: dob,
		Gender:      req.Gender,
		EthnicityID: req.EthnicityID,
		ReligionID:  req.ReligionID,
		Hometown:    req.Hometown,
		Phone:       req.Phone,
		Occupation:       req.Occupation,
		Status:           req.Status,
		FatherResidentID: req.FatherResidentID,
		MotherResidentID: req.MotherResidentID,
		Note:             req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	response.OK(c, dto.ToResidentResponse(updated))
}

func (h *ResidentHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã nhân khẩu không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	response.OK(c, gin.H{"message": "Xoá nhân khẩu thành công"})
}
