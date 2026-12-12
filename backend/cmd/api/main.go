package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"residence-operations/api/internal/delivery/httpapi"
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/infrastructure/config"
	"residence-operations/api/internal/infrastructure/postgres"
	"residence-operations/api/internal/infrastructure/security"
	"residence-operations/api/internal/usecase"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(log); err != nil {
		log.Error("fatal", "error", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := postgres.NewDB(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer db.Close()

	jwtSecret := cfg.JWTSecret
	if cfg.AuthProvider == "supabase" {
		jwtSecret = cfg.SupabaseJWTSecret
	}

	var clock domain.Clock = domain.SystemClock{}
	hasher := security.NewBcryptHasher()
	tokens := security.NewJWTIssuer(jwtSecret, cfg.TokenTTL)

	units := postgres.NewUnitRepo(db)
	profiles := postgres.NewProfileRepo(db)
	cards := postgres.NewAccessCardRepo(db)
	authRepo := postgres.NewAuthRepo(db)
	invoices := postgres.NewInvoiceRepo(db)
	tariffs := postgres.NewTariffRepo(db)
	records := postgres.NewUtilityRecordRepo(db)
	tokenPurchases := postgres.NewTokenPurchaseRepo(db)
	tickets := postgres.NewTicketRepo(db)
	facilities := postgres.NewFacilityRepo(db)
	bookings := postgres.NewBookingRepo(db)

	authSvc := usecase.NewAuthService(db, clock, profiles, authRepo, units, cards, hasher, tokens)
	profileSvc := usecase.NewProfileService(db, clock, units, profiles, cards, authRepo, invoices, hasher)
	billingSvc := usecase.NewBillingService(db, clock, units, invoices, tariffs, records, tokenPurchases)
	maintSvc := usecase.NewMaintenanceService(db, clock, units, profiles, tickets)
	facilitySvc := usecase.NewFacilityService(db, clock, facilities, bookings)

	if cfg.AuthProvider == "local" {
		created, err := authSvc.BootstrapAdmin(ctx, cfg.BootstrapAdminEmail, cfg.BootstrapAdminPassword)
		if err != nil {
			return err
		}
		if created {
			log.Info("bootstrap admin created", "identifier", cfg.BootstrapAdminEmail)
		}
		demoAccounts := []struct {
			email, password, name, phone string
			role                         domain.Role
			ensureUnit                   bool
		}{
			{"admin@hunianhub.id", "Admin123!", "Felix", "081200000001", domain.RoleAdmin, false},
			{"budi.santoso@hunianhub.id", "Resident123!", "Budi Santoso", "081200000002", domain.RoleResident, true},
			{"andi.pratama@hunianhub.id", "Tech123!", "Andi Pratama", "081200000003", domain.RoleTechnician, false},
		}
		for _, a := range demoAccounts {
			ok, err := authSvc.BootstrapAccount(ctx, a.email, a.password, a.name, a.phone, a.role, a.ensureUnit)
			if err != nil {
				return err
			}
			if ok {
				log.Info("demo account created", "identifier", a.email, "role", a.role)
			}
		}
	}

	srv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           httpapi.NewServer(authSvc, profileSvc, billingSvc, maintSvc, facilitySvc, cfg.CORSAllowedOrigins, log).Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() { errCh <- srv.ListenAndServe() }()
	log.Info("api listening", "addr", cfg.HTTPAddr, "auth_provider", cfg.AuthProvider)

	select {
	case err := <-errCh:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
	return nil
}
