// Package http is the driving adapter exposing the REST API with Gin.
package http

import (
	"log/slog"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/handlers"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
)

// Handlers groups all HTTP handlers injected from main.
type Handlers struct {
	Health *handlers.HealthHandler
}

// NewRouter builds the Gin engine and registers routes.
func NewRouter(logger *slog.Logger, h Handlers) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), middleware.RequestLogger(logger))

	v1 := r.Group("/api/v1")
	v1.GET("/health", h.Health.Check)

	return r
}
