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
	Tokens      ports.TokenManager
	Health      *handlers.HealthHandler
	Auth        *handlers.AuthHandler
	Departments *handlers.DepartmentHandler
	Users       *handlers.UserHandler
	Roles       *handlers.RoleHandler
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

	protected := v1.Group("", middleware.Auth(h.Tokens))
	{
		depts := protected.Group("/departments")
		{
			depts.GET("", middleware.RequirePermission("departments:read"), h.Departments.List)
			depts.GET("/:id", middleware.RequirePermission("departments:read"), h.Departments.GetByID)
			depts.POST("", middleware.RequirePermission("departments:write"), h.Departments.Create)
			depts.PUT("/:id", middleware.RequirePermission("departments:write"), h.Departments.Update)
			depts.DELETE("/:id", middleware.RequirePermission("departments:write"), h.Departments.Delete)
		}

		users := protected.Group("/users")
		{
			users.GET("", middleware.RequirePermission("users:read"), h.Users.List)
			users.GET("/:id", middleware.RequirePermission("users:read"), h.Users.GetByID)
			users.POST("", middleware.RequirePermission("users:write"), h.Users.Create)
			users.PUT("/:id", middleware.RequirePermission("users:write"), h.Users.Update)
			users.PATCH("/:id/password", middleware.RequirePermission("users:write"), h.Users.ResetPassword)
			users.DELETE("/:id", middleware.RequirePermission("users:write"), h.Users.Delete)
		}

		roles := protected.Group("/roles")
		{
			roles.GET("", middleware.RequirePermission("roles:read"), h.Roles.List)
		}
	}

	return r
}
