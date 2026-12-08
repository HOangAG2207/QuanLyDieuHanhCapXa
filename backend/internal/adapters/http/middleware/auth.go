package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

const authClaimsKey = "auth_claims"

// Auth validates the Bearer JWT access token and stores AuthClaims in the Gin context.
func Auth(tokens ports.TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		if header == "" {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Thiếu thông tin xác thực")
			return
		}
		parts := strings.SplitN(header, " ", 2)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || strings.TrimSpace(parts[1]) == "" {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Định dạng Authorization không hợp lệ")
			return
		}

		claims, err := tokens.ParseAccessToken(strings.TrimSpace(parts[1]))
		if err != nil {
			response.Error(c, http.StatusUnauthorized, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn")
			return
		}

		c.Set(authClaimsKey, claims)
		c.Next()
	}
}

// GetAuthClaims retrieves the authenticated user's claims from the Gin context.
func GetAuthClaims(c *gin.Context) (domain.AuthClaims, bool) {
	v, ok := c.Get(authClaimsKey)
	if !ok {
		return domain.AuthClaims{}, false
	}
	claims, ok := v.(domain.AuthClaims)
	return claims, ok
}
