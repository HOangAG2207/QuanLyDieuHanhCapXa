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

// ResidenceHandler serves /api/v1/residences and /api/v1/population-changes endpoints.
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
	var hamletID *uuid.UUID
	if raw := c.Query("hamlet_id"); raw != "" {
		parsed, err := uuid.Parse(raw)
		if err != nil {
			response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "hamlet_id không hợp lệ")
			return
		}
		hamletID = &parsed
	}

	items, total, err := h.svc.List(c.Request.Context(), domain.ResidenceFilter{
		Search:        c.Query("search"),
		HamletID:      hamletID,
		ResidenceType: c.Query("residence_type"),
		Status:        c.Query("status"),
		Page:          pg.Page,
		PageSize:      pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.ResidenceResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToResidenceResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *ResidenceHandler) Create(c *gin.Context) {
	var req dto.CreateResidenceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu đăng ký cư trú không hợp lệ")
		return
	}
	startDate, err := time.Parse("2006-01-02", req.StartDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày bắt đầu phải theo định dạng YYYY-MM-DD")
		return
	}
	endDate, err := parseOptionalDate(req.EndDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày kết thúc phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	created, err := h.svc.Create(c.Request.Context(), domain.CreateResidenceInput{
		ResidentID:    req.ResidentID,
		HouseholdID:   req.HouseholdID,
		HamletID:      req.HamletID,
		ResidenceType: req.ResidenceType,
		AddressDetail: req.AddressDetail,
		StartDate:     startDate,
		EndDate:       endDate,
		Status:        req.Status,
		Reason:        req.Reason,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residences"})
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	response.Created(c, dto.ToResidenceResponse(created))
}

func (h *ResidenceHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã đăng ký cư trú không hợp lệ")
		return
	}

	var req dto.UpdateResidenceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu cập nhật cư trú không hợp lệ")
		return
	}
	startDate, err := time.Parse("2006-01-02", req.StartDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày bắt đầu phải theo định dạng YYYY-MM-DD")
		return
	}
	endDate, err := parseOptionalDate(req.EndDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày kết thúc phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.Update(c.Request.Context(), id, domain.UpdateResidenceInput{
		HouseholdID:   req.HouseholdID,
		HamletID:      req.HamletID,
		ResidenceType: req.ResidenceType,
		AddressDetail: req.AddressDetail,
		StartDate:     startDate,
		EndDate:       endDate,
		Status:        req.Status,
		Reason:        req.Reason,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residences"})
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	response.OK(c, dto.ToResidenceResponse(updated))
}

func (h *ResidenceHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã đăng ký cư trú không hợp lệ")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.Delete(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residences"})
	response.OK(c, gin.H{"message": "Xoá đăng ký cư trú thành công"})
}

func (h *ResidenceHandler) ListPopulationChanges(c *gin.Context) {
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
	items, total, err := h.svc.ListPopulationChanges(c.Request.Context(), domain.PopulationChangeFilter{
		Search:     c.Query("search"),
		HamletID:   hamletID,
		ChangeType: c.Query("change_type"),
		Page:       pg.Page,
		PageSize:   pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.PopulationChangeResponse, 0, len(items))
	for _, item := range items {
		out = append(out, dto.ToPopulationChangeResponse(item))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}

func (h *ResidenceHandler) CreatePopulationChange(c *gin.Context) {
	var req dto.CreatePopulationChangeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu biến động nhân khẩu không hợp lệ")
		return
	}
	effDate, err := time.Parse("2006-01-02", req.EffectiveDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày hiệu lực phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	var residentID uuid.UUID
	if req.ResidentID != nil {
		residentID = *req.ResidentID
	}
	var newResInput *domain.CreateResidentInput
	if req.NewResident != nil {
		dob := effDate
		if req.NewResident.DateOfBirth != "" {
			parsedDOB, err := time.Parse("2006-01-02", req.NewResident.DateOfBirth)
			if err != nil {
				response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày sinh phải theo định dạng YYYY-MM-DD")
				return
			}
			dob = parsedDOB
		}
		newResInput = &domain.CreateResidentInput{
			HamletID:         req.NewResident.HamletID,
			PersonalID:       req.NewResident.PersonalID,
			FullName:         req.NewResident.FullName,
			DateOfBirth:      dob,
			Gender:           req.NewResident.Gender,
			EthnicityID:      req.NewResident.EthnicityID,
			ReligionID:       req.NewResident.ReligionID,
			Hometown:         req.NewResident.Hometown,
			Phone:            req.NewResident.Phone,
			Occupation:       req.NewResident.Occupation,
			Status:           domain.ResidentStatusActive,
			FatherResidentID: req.NewResident.FatherResidentID,
			MotherResidentID: req.NewResident.MotherResidentID,
			Note:             req.NewResident.Note,
		}
	}

	created, err := h.svc.CreatePopulationChange(c.Request.Context(), domain.CreatePopulationChangeInput{
		ResidentID:        residentID,
		HouseholdID:       req.HouseholdID,
		ChangeType:        req.ChangeType,
		EffectiveDate:     effDate,
		ReferenceNo:       req.ReferenceNo,
		Note:              req.Note,
		NewResident:       newResInput,
		RegisterPermanent: req.RegisterPermanent,
		NewHeadResidentID: req.NewHeadResidentID,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "population_changes"})
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residents"})
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "households"})
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "residences"})
	response.Created(c, dto.ToPopulationChangeResponse(created))
}

func (h *ResidenceHandler) UpdatePopulationChange(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hồ sơ hộ tịch không hợp lệ")
		return
	}
	var req dto.CreatePopulationChangeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu khai sinh / khai tử không hợp lệ")
		return
	}
	effDate, err := time.Parse("2006-01-02", req.EffectiveDate)
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Ngày đăng ký phải theo định dạng YYYY-MM-DD")
		return
	}

	claims, _ := middleware.GetAuthClaims(c)
	updated, err := h.svc.UpdatePopulationChange(c.Request.Context(), id, domain.UpdatePopulationChangeInput{
		HouseholdID:   req.HouseholdID,
		ChangeType:    req.ChangeType,
		EffectiveDate: effDate,
		ReferenceNo:   req.ReferenceNo,
		Note:          req.Note,
	}, claims.UserID, c.ClientIP())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "population_changes"})
	response.OK(c, dto.ToPopulationChangeResponse(updated))
}

func (h *ResidenceHandler) DeletePopulationChange(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", "Mã hồ sơ hộ tịch không hợp lệ")
		return
	}
	claims, _ := middleware.GetAuthClaims(c)
	if err := h.svc.DeletePopulationChange(c.Request.Context(), id, claims.UserID, c.ClientIP()); err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	h.hub.Broadcast(SSEEvent{Type: "data_updated", Resource: "population_changes"})
	response.OK(c, gin.H{"deleted": true})
}

func parseOptionalDate(raw *string) (*time.Time, error) {
	if raw == nil || *raw == "" {
		return nil, nil
	}
	t, err := time.Parse("2006-01-02", *raw)
	if err != nil {
		return nil, err
	}
	return &t, nil
}
