package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// AreaScope resolves the authenticated user's managed administrative unit scope
// (including recursive descendants) and attaches it to the request context.
// Users with the "superAdmin" role receive FullAccess.
func AreaScope(resolver ports.AreaScopeResolver) gin.HandlerFunc {
	return func(c *gin.Context) {
		if resolver == nil {
			c.Next()
			return
		}
		claims, ok := GetAuthClaims(c)
		if !ok {
			c.Next()
			return
		}

		var scope domain.AreaScope
		if claims.HasRole("superAdmin") {
			scope = domain.AreaScope{FullAccess: true}
		} else {
			var err error
			scope, err = resolver.ResolveUserScope(c.Request.Context(), claims.UserID)
			if err != nil {
				response.Error(c, http.StatusInternalServerError, "INTERNAL_ERROR", "Không thể xác định phạm vi đơn vị quản lý")
				c.Abort()
				return
			}
		}

		ctx := domain.WithAreaScope(c.Request.Context(), scope)
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}
