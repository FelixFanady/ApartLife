package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"strings"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

type ctxKeyPrincipal struct{}

func principalFrom(ctx context.Context) domain.Principal {
	p, _ := ctx.Value(ctxKeyPrincipal{}).(domain.Principal)
	return p
}

type Server struct {
	auth        *usecase.AuthService
	profiles    *usecase.ProfileService
	billing     *usecase.BillingService
	maintenance *usecase.MaintenanceService
	facilities  *usecase.FacilityService
	corsOrigins []string
	log         *slog.Logger
	mux         *http.ServeMux
}

func NewServer(
	auth *usecase.AuthService,
	profiles *usecase.ProfileService,
	billing *usecase.BillingService,
	maintenance *usecase.MaintenanceService,
	facilities *usecase.FacilityService,
	corsOrigins []string,
	log *slog.Logger,
) *Server {
	if log == nil {
		log = slog.Default()
	}
	s := &Server{
		auth:        auth,
		profiles:    profiles,
		billing:     billing,
		maintenance: maintenance,
		facilities:  facilities,
		corsOrigins: corsOrigins,
		log:         log,
		mux:         http.NewServeMux(),
	}
	s.registerRoutes()
	return s
}

func (s *Server) Handler() http.Handler {
	return s.withCORS(s.mux)
}

func (s *Server) withCORS(next http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, o := range s.corsOrigins {
		allowed[o] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && (len(allowed) == 0 || allowed[origin] || allowed["*"]) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) route(roles []domain.Role, h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		hdr := r.Header.Get("Authorization")
		if !strings.HasPrefix(hdr, "Bearer ") {
			writeError(w, http.StatusUnauthorized, "UNAUTHORIZED", "missing bearer token")
			return
		}
		token := strings.TrimSpace(strings.TrimPrefix(hdr, "Bearer "))
		p, err := s.auth.Authenticate(r.Context(), token)
		if err != nil {
			s.fail(w, r, err)
			return
		}
		if len(roles) > 0 && !p.HasRole(roles...) {
			writeError(w, http.StatusForbidden, "FORBIDDEN", "insufficient permissions")
			return
		}
		h(w, r.WithContext(context.WithValue(r.Context(), ctxKeyPrincipal{}, p)))
	}
}

func (s *Server) registerRoutes() {
	anyRole := []domain.Role{domain.RoleAdmin, domain.RoleResident, domain.RoleTechnician}
	adminOnly := []domain.Role{domain.RoleAdmin}
	adminOrResident := []domain.Role{domain.RoleAdmin, domain.RoleResident}
	residentOnly := []domain.Role{domain.RoleResident}
	adminOrTech := []domain.Role{domain.RoleAdmin, domain.RoleTechnician}

	s.mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	s.mux.HandleFunc("POST /api/v1/auth/login", s.handleLogin)
	s.mux.HandleFunc("POST /api/v1/auth/logout", s.route(anyRole, s.handleLogout))
	s.mux.HandleFunc("GET /api/v1/me", s.route(anyRole, s.handleMe))
	s.mux.HandleFunc("PATCH /api/v1/me", s.route(anyRole, s.handleUpdateMe))
	s.mux.HandleFunc("POST /api/v1/me/password", s.route(anyRole, s.handleChangePassword))

	s.mux.HandleFunc("GET /api/v1/units", s.route(adminOnly, s.handleListUnits))
	s.mux.HandleFunc("POST /api/v1/units", s.route(adminOnly, s.handleCreateUnit))
	s.mux.HandleFunc("GET /api/v1/units/{id}", s.route(adminOrResident, s.handleGetUnit))
	s.mux.HandleFunc("PATCH /api/v1/units/{id}", s.route(adminOnly, s.handleUpdateUnit))
	s.mux.HandleFunc("DELETE /api/v1/units/{id}", s.route(adminOnly, s.handleDeleteUnit))

	s.mux.HandleFunc("GET /api/v1/profiles", s.route(adminOnly, s.handleListProfiles))
	s.mux.HandleFunc("POST /api/v1/profiles", s.route(adminOnly, s.handleCreateProfile))
	s.mux.HandleFunc("GET /api/v1/profiles/{id}", s.route(adminOnly, s.handleGetProfile))
	s.mux.HandleFunc("PATCH /api/v1/profiles/{id}", s.route(adminOnly, s.handleUpdateProfile))
	s.mux.HandleFunc("DELETE /api/v1/profiles/{id}", s.route(adminOnly, s.handleDeleteProfile))

	s.mux.HandleFunc("GET /api/v1/access-cards", s.route(adminOrResident, s.handleListAccessCards))
	s.mux.HandleFunc("POST /api/v1/access-cards", s.route(adminOnly, s.handleCreateAccessCard))
	s.mux.HandleFunc("PATCH /api/v1/access-cards/{id}", s.route(adminOnly, s.handleUpdateAccessCard))
	s.mux.HandleFunc("DELETE /api/v1/access-cards/{id}", s.route(adminOnly, s.handleDeleteAccessCard))

	s.mux.HandleFunc("GET /api/v1/invoices", s.route(adminOrResident, s.handleListInvoices))
	s.mux.HandleFunc("POST /api/v1/invoices", s.route(adminOnly, s.handleCreateInvoice))
	s.mux.HandleFunc("GET /api/v1/invoices/{id}", s.route(adminOrResident, s.handleGetInvoice))
	s.mux.HandleFunc("POST /api/v1/invoices/{id}/payment-proof", s.route(residentOnly, s.handleSubmitPaymentProof))
	s.mux.HandleFunc("POST /api/v1/invoices/{id}/verify", s.route(adminOnly, s.handleVerifyInvoice))
	s.mux.HandleFunc("POST /api/v1/invoices/{id}/cancel", s.route(adminOnly, s.handleCancelInvoice))

	s.mux.HandleFunc("GET /api/v1/utility-tariffs", s.route(adminOrResident, s.handleListTariffs))
	s.mux.HandleFunc("PATCH /api/v1/utility-tariffs/{id}", s.route(adminOnly, s.handleUpdateTariff))
	s.mux.HandleFunc("GET /api/v1/utility-records", s.route(adminOrResident, s.handleListUtilityRecords))
	s.mux.HandleFunc("POST /api/v1/utility-records", s.route(adminOnly, s.handleCreateUtilityRecord))
	s.mux.HandleFunc("GET /api/v1/token-purchases", s.route(adminOrResident, s.handleListTokenPurchases))
	s.mux.HandleFunc("POST /api/v1/token-purchases", s.route(residentOnly, s.handleCreateTokenPurchase))

	s.mux.HandleFunc("GET /api/v1/maintenance-tickets", s.route(anyRole, s.handleListTickets))
	s.mux.HandleFunc("POST /api/v1/maintenance-tickets", s.route(adminOrResident, s.handleCreateTicket))
	s.mux.HandleFunc("GET /api/v1/maintenance-tickets/{id}", s.route(anyRole, s.handleGetTicket))
	s.mux.HandleFunc("POST /api/v1/maintenance-tickets/{id}/assign", s.route(adminOnly, s.handleAssignTicket))
	s.mux.HandleFunc("PATCH /api/v1/maintenance-tickets/{id}/status", s.route(adminOrTech, s.handleUpdateTicketStatus))

	s.mux.HandleFunc("GET /api/v1/facilities", s.route(adminOrResident, s.handleListFacilities))
	s.mux.HandleFunc("POST /api/v1/facilities", s.route(adminOnly, s.handleCreateFacility))
	s.mux.HandleFunc("GET /api/v1/facilities/{id}", s.route(adminOrResident, s.handleGetFacility))
	s.mux.HandleFunc("PATCH /api/v1/facilities/{id}", s.route(adminOnly, s.handleUpdateFacility))
	s.mux.HandleFunc("DELETE /api/v1/facilities/{id}", s.route(adminOnly, s.handleDeleteFacility))
	s.mux.HandleFunc("GET /api/v1/facilities/{id}/availability", s.route(adminOrResident, s.handleFacilityAvailability))

	s.mux.HandleFunc("GET /api/v1/facility-bookings", s.route(adminOrResident, s.handleListBookings))
	s.mux.HandleFunc("POST /api/v1/facility-bookings", s.route(residentOnly, s.handleCreateBooking))
	s.mux.HandleFunc("POST /api/v1/facility-bookings/{id}/cancel", s.route(adminOrResident, s.handleCancelBooking))
	s.mux.HandleFunc("POST /api/v1/facility-bookings/{id}/complete", s.route(adminOnly, s.handleCompleteBooking))
}
