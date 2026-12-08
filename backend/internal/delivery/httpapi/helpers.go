package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"residence-operations/api/internal/domain"
)

type pageMeta struct {
	Limit  int `json:"limit"`
	Offset int `json:"offset"`
	Total  int `json:"total"`
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{"data": data})
}

func writePage[T any](w http.ResponseWriter, page domain.Page[T]) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"data": page.Items,
		"meta": pageMeta{Limit: page.Limit, Offset: page.Offset, Total: page.Total},
	})
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"error": map[string]string{
			"code":    code,
			"message": message,
		},
	})
}

func (s *Server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var de *domain.Error
	if errors.As(err, &de) {
		switch de.Kind {
		case domain.KindInvalid:
			writeError(w, http.StatusBadRequest, "VALIDATION_ERROR", de.Message)
		case domain.KindNotFound:
			writeError(w, http.StatusNotFound, "NOT_FOUND", de.Message)
		case domain.KindConflict:
			writeError(w, http.StatusConflict, "CONFLICT", de.Message)
		case domain.KindUnauthorized:
			writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", de.Message)
		case domain.KindForbidden:
			writeError(w, http.StatusForbidden, "FORBIDDEN", de.Message)
		case domain.KindInvalidState:
			writeError(w, http.StatusUnprocessableEntity, "INVALID_STATE", de.Message)
		default:
			writeError(w, http.StatusBadRequest, "BAD_REQUEST", de.Message)
		}
		return
	}
	s.log.Error("internal error", "method", r.Method, "path", r.URL.Path, "error", err)
	writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
}

func decodeJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 8<<20))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return domain.Invalid("invalid JSON payload: %s", err.Error())
	}
	return nil
}

func pageQuery(r *http.Request) domain.PageRequest {
	q := r.URL.Query()
	limit, _ := strconv.Atoi(q.Get("limit"))
	offset, _ := strconv.Atoi(q.Get("offset"))
	return domain.PageRequest{Limit: limit, Offset: offset}.Normalize()
}

func queryIntPtr(r *http.Request, key string) (*int, error) {
	raw := strings.TrimSpace(r.URL.Query().Get(key))
	if raw == "" {
		return nil, nil
	}
	v, err := strconv.Atoi(raw)
	if err != nil {
		return nil, domain.Invalid("%s must be an integer", key)
	}
	return &v, nil
}

func queryStrPtr(r *http.Request, key string) *string {
	raw := strings.TrimSpace(r.URL.Query().Get(key))
	if raw == "" {
		return nil
	}
	return &raw
}

func pathInt(r *http.Request, key string) (int, error) {
	v, err := strconv.Atoi(r.PathValue(key))
	if err != nil {
		return 0, domain.Invalid("invalid %s", key)
	}
	return v, nil
}
