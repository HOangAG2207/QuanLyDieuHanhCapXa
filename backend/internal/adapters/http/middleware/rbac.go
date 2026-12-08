package middleware

import (
	"net/http"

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
