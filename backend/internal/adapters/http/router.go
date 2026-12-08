// Package http is the driving adapter exposing the REST API with Gin.
package http

import (
	"log/slog"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/handlers"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

// Handlers groups all HTTP handlers and auth dependencies injected from main.
type Handlers struct {
	Tokens ports.TokenManager
	Health *handlers.HealthHandler
	Auth   *handlers.AuthHandler
}

// NewRouter builds the Gin engine and registers routes.
func NewRouter(logger *slog.Logger, h Handlers) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), middleware.RequestLogger(logger))

	v1 := r.Group("/api/v1")
	v1.GET("/health", h.Health.Check)

	authGroup := v1.Group("/auth")
	{
		authGroup.POST("/login", h.Auth.Login)
		authGroup.POST("/refresh", h.Auth.Refresh)
		authGroup.POST("/logout", h.Auth.Logout)
		authGroup.GET("/me", middleware.Auth(h.Tokens), h.Auth.Me)
	}

	return r
}
