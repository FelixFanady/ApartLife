package httpapi

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
)

func newTestServer() *Server {
	return NewServer(nil, nil, Services{}, slog.New(slog.NewTextHandler(io.Discard, nil)))
}

func TestRoutesRegisterWithoutConflict(t *testing.T) {
	if newTestServer().Handler() == nil {
		t.Fatal("handler is nil")
	}
}

func TestProtectedRoutesRequireBearerToken(t *testing.T) {
	h := newTestServer().Handler()
	paths := []string{
		"/api/v1/admin/invoices", "/api/v1/resident/dashboard", "/api/v1/security/visitor-passes",
		"/api/v1/laundry/orders", "/api/v1/technician/maintenance-tickets", "/api/v1/announcements",
	}
	for _, path := range paths {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		if rec.Code != http.StatusUnauthorized {
			t.Errorf("%s: status = %d, want 401", path, rec.Code)
		}
	}
}

func TestHealthzIsPublic(t *testing.T) {
	rec := httptest.NewRecorder()
	newTestServer().Handler().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
}
