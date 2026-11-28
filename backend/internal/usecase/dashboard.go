package usecase

import (
	"context"

	"residence-operations/api/internal/domain"
)

type DashboardService struct {
	clock        domain.Clock
	units        domain.UnitRepository
	users        domain.UserRepository
	invoices     domain.InvoiceRepository
	tickets      domain.MaintenanceTicketRepository
	alerts       domain.EmergencyAlertRepository
	cardRequests domain.CardRequestRepository
	cards        domain.AccessCardRepository
	permits      domain.PermitRepository
	packages     domain.PackageRepository
	laundry      domain.LaundryOrderRepository
	visitors     domain.VisitorPassRepository
	bookings     domain.FacilityBookingRepository
}

type DashboardDeps struct {
	Clock        domain.Clock
	Units        domain.UnitRepository
	Users        domain.UserRepository
	Invoices     domain.InvoiceRepository
	Tickets      domain.MaintenanceTicketRepository
	Alerts       domain.EmergencyAlertRepository
	CardRequests domain.CardRequestRepository
	Cards        domain.AccessCardRepository
	Permits      domain.PermitRepository
	Packages     domain.PackageRepository
	Laundry      domain.LaundryOrderRepository
	Visitors     domain.VisitorPassRepository
	Bookings     domain.FacilityBookingRepository
}

func NewDashboardService(d DashboardDeps) *DashboardService {
	return &DashboardService{
		clock: d.Clock, units: d.Units, users: d.Users, invoices: d.Invoices, tickets: d.Tickets, alerts: d.Alerts,
		cardRequests: d.CardRequests, cards: d.Cards, permits: d.Permits, packages: d.Packages, laundry: d.Laundry,
		visitors: d.Visitors, bookings: d.Bookings,
	}
}

type counter struct{ err error }

func (c *counter) n(total int, err error) int {
	if c.err == nil {
		c.err = err
	}
	return total
}

type ResidentDashboard struct {
	Unit                *domain.Unit   `json:"unit"`
	OutstandingInvoices int            `json:"outstanding_invoices"`
	OutstandingAmount   domain.Decimal `json:"outstanding_amount"`
	PackagesWaiting     int            `json:"packages_waiting"`
	ActiveLaundryOrders int            `json:"active_laundry_orders"`
	OpenTickets         int            `json:"open_tickets"`
	ConfirmedBookings   int            `json:"confirmed_bookings"`
	ActiveVisitorPasses int            `json:"active_visitor_passes"`
	ActiveCards         int            `json:"active_cards"`
	ActiveAlerts        int            `json:"active_alerts"`
}

func (s *DashboardService) Resident(ctx context.Context, p domain.Principal) (*ResidentDashboard, error) {
	unitID, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	unit, err := s.units.GetByID(ctx, unitID)
	if err != nil {
		return nil, err
	}
	d := &ResidentDashboard{Unit: unit}
	var c counter
	d.OutstandingInvoices, d.OutstandingAmount, c.err = s.invoices.OutstandingForUnit(ctx, unitID)
	d.PackagesWaiting = c.n(countOf(s.packages.List(ctx, domain.PackageFilter{UnitID: unitID, Status: domain.PackageWaitingPickup}, onePage)))
	allLaundry := c.n(countOf(s.laundry.List(ctx, domain.LaundryFilter{UnitID: unitID}, onePage)))
	doneLaundry := c.n(countOf(s.laundry.List(ctx, domain.LaundryFilter{UnitID: unitID, Status: domain.LaundryCompleted}, onePage)))
	d.ActiveLaundryOrders = allLaundry - doneLaundry
	for _, st := range []domain.TicketStatus{domain.TicketOpen, domain.TicketAssigned, domain.TicketInProgress} {
		d.OpenTickets += c.n(countOf(s.tickets.List(ctx, domain.TicketFilter{UnitID: unitID, Status: st}, onePage)))
	}
	d.ConfirmedBookings = c.n(countOf(s.bookings.List(ctx, domain.BookingFilter{UserID: p.UserID, Status: domain.BookingConfirmed}, onePage)))
	d.ActiveVisitorPasses = c.n(countOf(s.visitors.List(ctx, domain.VisitorFilter{UnitID: unitID, Status: domain.VisitorActive}, onePage)))
	d.ActiveCards = c.n(countOf(s.cards.List(ctx, domain.AccessCardFilter{UnitID: unitID, Status: domain.CardActive}, onePage)))
	d.ActiveAlerts = c.n(countOf(s.alerts.List(ctx, domain.AlertFilter{UnitID: unitID, ActiveOnly: true}, onePage)))
	return d, c.err
}

type AdminDashboard struct {
	Units               domain.UnitStats      `json:"units"`
	Residents           int                   `json:"residents"`
	Billing             domain.BillingSummary `json:"billing"`
	Tickets             domain.TicketStats    `json:"tickets"`
	ActiveAlerts        int                   `json:"active_alerts"`
	PendingCardRequests int                   `json:"pending_card_requests"`
	PendingPermits      int                   `json:"pending_permits"`
	PackagesWaiting     int                   `json:"packages_waiting"`
}

func (s *DashboardService) Admin(ctx context.Context) (*AdminDashboard, error) {
	d := &AdminDashboard{}
	var c counter
	d.Units, c.err = s.units.Stats(ctx)
	if c.err == nil {
		d.Billing, c.err = s.invoices.Summary(ctx, today(s.clock))
	}
	if c.err == nil {
		d.Tickets, c.err = s.tickets.Stats(ctx, "")
	}
	d.Residents = c.n(s.users.CountByRole(ctx, domain.RoleResident))
	d.ActiveAlerts = c.n(s.alerts.CountActive(ctx))
	d.PendingCardRequests = c.n(countOf(s.cardRequests.List(ctx, domain.CardRequestFilter{Status: domain.CardRequestPending}, onePage)))
	d.PendingPermits = c.n(countOf(s.permits.List(ctx, domain.PermitFilter{Status: domain.PermitSubmitted}, onePage)))
	d.PackagesWaiting = c.n(countOf(s.packages.List(ctx, domain.PackageFilter{Status: domain.PackageWaitingPickup}, onePage)))
	return d, c.err
}

type SecurityDashboard struct {
	ActiveAlerts    int                          `json:"active_alerts"`
	VisitorsToday   map[domain.VisitorStatus]int `json:"visitors_today"`
	PackagesWaiting int                          `json:"packages_waiting"`
	ConfirmedToday  int                          `json:"facility_bookings_today"`
}

func (s *DashboardService) Security(ctx context.Context) (*SecurityDashboard, error) {
	d := &SecurityDashboard{}
	var c counter
	day := today(s.clock)
	d.ActiveAlerts = c.n(s.alerts.CountActive(ctx))
	d.PackagesWaiting = c.n(countOf(s.packages.List(ctx, domain.PackageFilter{Status: domain.PackageWaitingPickup}, onePage)))
	d.ConfirmedToday = c.n(countOf(s.bookings.List(ctx, domain.BookingFilter{Status: domain.BookingConfirmed, Date: &day}, onePage)))
	if c.err == nil {
		if _, err := s.visitors.ExpireBefore(ctx, day); err != nil {
			return nil, err
		}
		d.VisitorsToday, c.err = s.visitors.CountByStatusOn(ctx, day)
	}
	return d, c.err
}

type LaundryDashboard struct {
	Open         map[domain.LaundryStatus]int `json:"open_orders_by_status"`
	CreatedToday map[domain.LaundryStatus]int `json:"created_today_by_status"`
}

func (s *DashboardService) Laundry(ctx context.Context) (*LaundryDashboard, error) {
	d := &LaundryDashboard{Open: map[domain.LaundryStatus]int{}}
	var c counter
	for _, st := range []domain.LaundryStatus{
		domain.LaundryOrderPlaced, domain.LaundryReceived, domain.LaundryWashing, domain.LaundryIroning, domain.LaundryReadyForPickup,
	} {
		d.Open[st] = c.n(countOf(s.laundry.List(ctx, domain.LaundryFilter{Status: st}, onePage)))
	}
	if c.err == nil {
		d.CreatedToday, c.err = s.laundry.CountByStatusOn(ctx, today(s.clock))
	}
	return d, c.err
}

type TechnicianDashboard struct {
	Tickets domain.TicketStats `json:"tickets"`
}

func (s *DashboardService) Technician(ctx context.Context, p domain.Principal) (*TechnicianDashboard, error) {
	st, err := s.tickets.Stats(ctx, p.UserID)
	return &TechnicianDashboard{Tickets: st}, err
}
