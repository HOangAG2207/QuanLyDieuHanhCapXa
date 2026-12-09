package middleware

import (
	"net/http"
	"slices"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// RequirePermission ensures the authenticated user holds the specified permission code.
func RequirePermission(permission string) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := GetAuthClaims(c)
		if !ok {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
			return
		}
		if !claims.HasPermission(permission) {
			response.Error(c, http.StatusForbidden, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này")
			return
		}
		c.Next()
	}
}

// RequireAnyPermission ensures the authenticated user holds at least one of the given permission codes.
func RequireAnyPermission(permissions ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := GetAuthClaims(c)
		if !ok {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
			return
		}
		for _, p := range permissions {
			if claims.HasPermission(p) {
				c.Next()
				return
			}
		}
		response.Error(c, http.StatusForbidden, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này")
	}
}

// RequireRole ensures the authenticated user holds the specified role code (e.g. "admin").
func RequireRole(role string) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := GetAuthClaims(c)
		if !ok {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực")
			return
		}
		if !slices.Contains(claims.Roles, role) {
			response.Error(c, http.StatusForbidden, "FORBIDDEN", "Chỉ quản trị viên hệ thống mới có quyền thực hiện thao tác này")
			return
		}
		c.Next()
	}
}
