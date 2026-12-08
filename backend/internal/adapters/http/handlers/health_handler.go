// Package handlers contains Gin HTTP handlers (driving adapter).
package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

// HealthHandler serves health check endpoints.
type HealthHandler struct {
	svc ports.HealthService
}

// NewHealthHandler creates a HealthHandler.
func NewHealthHandler(svc ports.HealthService) *HealthHandler {
	return &HealthHandler{svc: svc}
}

// Check handles GET /api/v1/health.
func (h *HealthHandler) Check(c *gin.Context) {
	status := h.svc.Check(c.Request.Context())
	code := http.StatusOK
	if status.Status != domain.HealthUp {
		code = http.StatusServiceUnavailable
	}
	c.JSON(code, gin.H{"data": status})
}
