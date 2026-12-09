// Package apperror maps domain errors to HTTP status codes and API error codes.
package apperror

import (
	"errors"
	"net/http"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// Map converts a domain error into (HTTP status, error code, Vietnamese message).
func Map(err error) (status int, code string, message string) {
	status, code, message = mapSentinel(err)
	var rule *domain.RuleError
	if errors.As(err, &rule) && status != http.StatusInternalServerError {
		message = rule.Message
	}
	return status, code, message
}

func mapSentinel(err error) (status int, code string, message string) {
	switch {
	case errors.Is(err, domain.ErrInvalidCredentials):
		return http.StatusUnauthorized, "INVALID_CREDENTIALS", "Tên đăng nhập hoặc mật khẩu không đúng"
	case errors.Is(err, domain.ErrAccountDisabled):
		return http.StatusForbidden, "ACCOUNT_DISABLED", "Tài khoản đã bị vô hiệu hoá"
	case errors.Is(err, domain.ErrInvalidToken):
		return http.StatusUnauthorized, "INVALID_TOKEN", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"
	case errors.Is(err, domain.ErrUnauthorized):
		return http.StatusUnauthorized, "UNAUTHORIZED", "Chưa xác thực hoặc phiên đăng nhập đã hết hạn"
	case errors.Is(err, domain.ErrForbidden):
		return http.StatusForbidden, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này"
	case errors.Is(err, domain.ErrNotFound):
		return http.StatusNotFound, "NOT_FOUND", "Không tìm thấy dữ liệu yêu cầu"
	case errors.Is(err, domain.ErrConflict):
		return http.StatusConflict, "CONFLICT", "Dữ liệu đã tồn tại hoặc xung đột"
	case errors.Is(err, domain.ErrInvalidInput):
		return http.StatusBadRequest, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ"
	default:
		return http.StatusInternalServerError, "INTERNAL_ERROR", "Lỗi hệ thống, vui lòng thử lại sau"
	}
}
