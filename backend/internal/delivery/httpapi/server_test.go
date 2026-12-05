package httpapi

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRoutesAndUnauthorized(t *testing.T) {
	srv := NewServer(nil, nil, nil, nil, nil, nil, nil)
	h := srv.Handler()

	// Health check is public
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /healthz = %d, want 200", rec.Code)
	}

	// Protected routes across all 5 modules return 401 without bearer token
	protected := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/v1/me"},
		{http.MethodGet, "/api/v1/units"},
		{http.MethodGet, "/api/v1/profiles"},
		{http.MethodGet, "/api/v1/access-cards"},
		{http.MethodGet, "/api/v1/invoices"},
		{http.MethodGet, "/api/v1/utility-tariffs"},
		{http.MethodGet, "/api/v1/utility-records"},
		{http.MethodGet, "/api/v1/token-purchases"},
		{http.MethodGet, "/api/v1/maintenance-tickets"},
		{http.MethodGet, "/api/v1/facilities"},
		{http.MethodGet, "/api/v1/facility-bookings"},
	}
	for _, tc := range protected {
		req := httptest.NewRequest(tc.method, tc.path, nil)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("%s %s = %d, want 401", tc.method, tc.path, rec.Code)
		}
	}
}
