package handlers

import (
	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/pagination"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// DashboardHandler serves /api/v1/dashboard/stats and /api/v1/audit-logs.
type DashboardHandler struct {
	svc ports.DashboardService
}

// NewDashboardHandler creates a DashboardHandler.
func NewDashboardHandler(svc ports.DashboardService) *DashboardHandler {
	return &DashboardHandler{svc: svc}
}

func (h *DashboardHandler) Stats(c *gin.Context) {
	stats, err := h.svc.GetStats(c.Request.Context())
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}
	response.OK(c, dto.ToDashboardStatsResponse(stats))
}

func (h *DashboardHandler) ListAuditLogs(c *gin.Context) {
	pg := pagination.Parse(c.Query("page"), c.Query("page_size"))
	items, total, err := h.svc.ListAuditLogs(c.Request.Context(), domain.AuditLogFilter{
		ResourceType: c.Query("resource_type"),
		Action:       c.Query("action"),
		Page:         pg.Page,
		PageSize:     pg.PageSize,
	})
	if err != nil {
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
		return
	}

	out := make([]dto.AuditLogResponse, 0, len(items))
	for _, it := range items {
		out = append(out, dto.ToAuditLogResponse(it))
	}
	response.Paginated(c, out, response.Meta{
		Page:     pg.Page,
		PageSize: pg.PageSize,
		Total:    total,
	})
}
