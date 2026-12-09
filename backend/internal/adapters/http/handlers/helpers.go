package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/dto"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/apperror"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/response"
)

// errQuery reports a malformed query parameter; its message is shown to the user.
type errQuery struct{ msg string }

func (e errQuery) Error() string { return e.msg }

// writeError maps any error (domain, malformed date, malformed query) to a JSON error response.
func writeError(c *gin.Context, err error) {
	var q errQuery
	switch {
	case errors.As(err, &q):
		badRequest(c, q.msg)
	case errors.Is(err, dto.ErrBadDate):
		badRequest(c, "Ngày phải theo định dạng YYYY-MM-DD")
	default:
		status, code, msg := apperror.Map(err)
		response.Error(c, status, code, msg)
	}
}

func badRequest(c *gin.Context, msg string) {
	response.Error(c, http.StatusBadRequest, "VALIDATION_ERROR", msg)
}

// pathUUID parses the :name path parameter, writing a 400 response on failure.
func pathUUID(c *gin.Context, name, label string) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param(name))
	if err != nil {
		badRequest(c, label+" không hợp lệ")
		return uuid.Nil, false
	}
	return id, true
}

func queryUUID(c *gin.Context, name string) (*uuid.UUID, error) {
	raw := c.Query(name)
	if raw == "" {
		return nil, nil
	}
	v, err := uuid.Parse(raw)
	if err != nil {
		return nil, errQuery{name + " không hợp lệ"}
	}
	return &v, nil
}

func queryNonNegInt(c *gin.Context, name string) (*int, error) {
	raw := c.Query(name)
	if raw == "" {
		return nil, nil
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v < 0 {
		return nil, errQuery{name + " phải là số nguyên không âm"}
	}
	return &v, nil
}

func queryBool(c *gin.Context, name string) (*bool, error) {
	raw := c.Query(name)
	if raw == "" {
		return nil, nil
	}
	v, err := strconv.ParseBool(raw)
	if err != nil {
		return nil, errQuery{name + " chỉ nhận true hoặc false"}
	}
	return &v, nil
}

func queryDate(c *gin.Context, name string) (*time.Time, error) {
	raw := c.Query(name)
	if raw == "" {
		return nil, nil
	}
	v, err := dto.ParseDate(raw)
	if err != nil {
		return nil, errQuery{name + " phải theo định dạng YYYY-MM-DD"}
	}
	return &v, nil
}

// firstErr returns the first non-nil error.
func firstErr(errs ...error) error {
	for _, err := range errs {
		if err != nil {
			return err
		}
	}
	return nil
}
