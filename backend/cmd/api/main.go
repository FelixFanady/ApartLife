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

	hasher := security.NewBcryptHasher()
	tokens := security.NewJWTIssuer(cfg.JWTSecret, cfg.TokenTTL)
	users := postgres.NewUserRepo(db)
	units := postgres.NewUnitRepo(db)

	auth := usecase.NewAuthService(users, hasher, tokens)
	admin := usecase.NewAdminService(units, users, hasher)

	var clock domain.Clock = domain.SystemClock{}
	cards := postgres.NewAccessCardRepo(db)
	cardRequests := postgres.NewCardRequestRepo(db)
	invoices := postgres.NewInvoiceRepo(db)
	packages := postgres.NewPackageRepo(db)
	laundry := postgres.NewLaundryRepo(db)
	facilities := postgres.NewFacilityRepo(db)
	bookings := postgres.NewBookingRepo(db)
	tickets := postgres.NewTicketRepo(db)
	visitors := postgres.NewVisitorRepo(db)
	permits := postgres.NewPermitRepo(db)
	alerts := postgres.NewAlertRepo(db)

	services := httpapi.Services{
		Cards: usecase.NewCardService(db, clock, units, cards, cardRequests, invoices),
		Billing: usecase.NewBillingService(db, clock, units, invoices, postgres.NewTariffRepo(db),
			postgres.NewUtilityRecordRepo(db), postgres.NewTokenPurchaseRepo(db)),
		Packages:      usecase.NewPackageService(clock, units, packages),
		Laundry:       usecase.NewLaundryService(db, clock, laundry, invoices),
		Facilities:    usecase.NewFacilityService(clock, facilities, bookings),
		Maintenance:   usecase.NewMaintenanceService(clock, units, users, tickets),
		Visitors:      usecase.NewVisitorService(clock, visitors),
		Parking:       usecase.NewParkingService(db, units, postgres.NewParkingSlotRepo(db), postgres.NewVehicleRepo(db)),
		Permits:       usecase.NewPermitService(db, clock, permits, invoices),
		Emergency:     usecase.NewEmergencyService(clock, alerts),
		LostFound:     usecase.NewLostFoundService(clock, postgres.NewLostFoundRepo(db)),
		Announcements: usecase.NewAnnouncementService(postgres.NewAnnouncementRepo(db)),
		Dashboard: usecase.NewDashboardService(usecase.DashboardDeps{
			Clock: clock, Units: units, Users: users, Invoices: invoices, Tickets: tickets, Alerts: alerts,
			CardRequests: cardRequests, Cards: cards, Permits: permits, Packages: packages, Laundry: laundry,
			Visitors: visitors, Bookings: bookings,
		}),
	}

	created, err := auth.BootstrapAdmin(ctx, cfg.BootstrapAdminEmail, cfg.BootstrapAdminPassword)
	if err != nil {
		return err
	}
	if created {
		log.Info("bootstrap admin created", "email", cfg.BootstrapAdminEmail)
	}

	srv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           httpapi.NewServer(auth, admin, services, log).Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() { errCh <- srv.ListenAndServe() }()
	log.Info("api listening", "addr", cfg.HTTPAddr)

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
