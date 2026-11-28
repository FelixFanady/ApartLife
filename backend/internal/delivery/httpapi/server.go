package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

type Services struct {
	Cards         *usecase.CardService
	Billing       *usecase.BillingService
	Packages      *usecase.PackageService
	Laundry       *usecase.LaundryService
	Facilities    *usecase.FacilityService
	Maintenance   *usecase.MaintenanceService
	Visitors      *usecase.VisitorService
	Parking       *usecase.ParkingService
	Permits       *usecase.PermitService
	Emergency     *usecase.EmergencyService
	LostFound     *usecase.LostFoundService
	Announcements *usecase.AnnouncementService
	Dashboard     *usecase.DashboardService
}

type Server struct {
	Services
	auth  *usecase.AuthService
	admin *usecase.AdminService
	log   *slog.Logger
	mux   *http.ServeMux
}

func NewServer(auth *usecase.AuthService, admin *usecase.AdminService, svc Services, log *slog.Logger) *Server {
	s := &Server{Services: svc, auth: auth, admin: admin, log: log, mux: http.NewServeMux()}
	s.routes()
	s.routesAccess()
	s.routesFinance()
	s.routesServices()
	s.routesOperations()
	s.routesCommunity()
	s.routesDashboards()
	return s
}

func (s *Server) Handler() http.Handler { return s.recoverer(s.mux) }

type handlerFunc func(w http.ResponseWriter, r *http.Request, p domain.Principal) error

type principalKey struct{}

func (s *Server) route(pattern string, h handlerFunc, roles ...domain.Role) {
	s.mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || token == "" {
			s.fail(w, r, domain.Unauthorized("missing bearer token"))
			return
		}
		p, err := s.auth.Authenticate(r.Context(), token)
		if err != nil {
			s.fail(w, r, err)
			return
		}
		if len(roles) > 0 && !p.HasRole(roles...) {
			s.fail(w, r, domain.Forbidden("your role is not allowed to access this resource"))
			return
		}
		r = r.WithContext(context.WithValue(r.Context(), principalKey{}, p))
		if err := h(w, r, p); err != nil {
			s.fail(w, r, err)
		}
	})
}

func (s *Server) public(pattern string, h func(w http.ResponseWriter, r *http.Request) error) {
	s.mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
		if err := h(w, r); err != nil {
			s.fail(w, r, err)
		}
	})
}

func (s *Server) recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				s.log.Error("panic", "path", r.URL.Path, "panic", rec)
				writeJSON(w, http.StatusInternalServerError, errorBody("internal server error"))
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func (s *Server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var de *domain.Error
	if !errors.As(err, &de) {
		s.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("internal server error"))
		return
	}
	status := http.StatusInternalServerError
	switch de.Kind {
	case domain.KindInvalid:
		status = http.StatusUnprocessableEntity
	case domain.KindNotFound:
		status = http.StatusNotFound
	case domain.KindConflict, domain.KindInvalidState:
		status = http.StatusConflict
	case domain.KindUnauthorized:
		status = http.StatusUnauthorized
	case domain.KindForbidden:
		status = http.StatusForbidden
	}
	writeJSON(w, status, errorBody(de.Message))
}

func errorBody(msg string) map[string]any { return map[string]any{"error": msg} }

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func decode(r *http.Request, dst any) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return domain.Invalid("invalid request body: %v", err)
	}
	return nil
}

func pageOf(r *http.Request) domain.PageRequest {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	return domain.PageRequest{Limit: limit, Offset: offset}
}

func (s *Server) routes() {
	s.public("GET /healthz", func(w http.ResponseWriter, r *http.Request) error {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
		return nil
	})
	s.public("POST /api/v1/auth/login", s.login)

	s.route("GET /api/v1/me", s.me)
	s.route("PATCH /api/v1/me", s.updateMe)
	s.route("POST /api/v1/me/password", s.changePassword)

	admin := []domain.Role{domain.RoleAdmin}
	s.route("GET /api/v1/admin/units", s.listUnits, admin...)
	s.route("POST /api/v1/admin/units", s.createUnit, admin...)
	s.route("GET /api/v1/admin/units/{id}", s.getUnit, admin...)
	s.route("PATCH /api/v1/admin/units/{id}", s.updateUnit, admin...)

	s.route("GET /api/v1/admin/users", s.listUsers, admin...)
	s.route("POST /api/v1/admin/users", s.createUser, admin...)
	s.route("GET /api/v1/admin/users/{id}", s.getUser, admin...)
	s.route("PATCH /api/v1/admin/users/{id}", s.updateUser, admin...)

	s.route("GET /api/v1/resident/unit", s.residentUnit, domain.RoleResident)
}
