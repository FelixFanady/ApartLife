package usecase

import (
	"context"
	"time"

	"residence-operations/api/internal/domain"
)

type PackageService struct {
	clock    domain.Clock
	units    domain.UnitRepository
	packages domain.PackageRepository
}

func NewPackageService(clock domain.Clock, units domain.UnitRepository, packages domain.PackageRepository) *PackageService {
	return &PackageService{clock: clock, units: units, packages: packages}
}

type RegisterPackageInput struct {
	UnitID          string  `json:"unit_id"`
	RecipientName   string  `json:"recipient_name"`
	CourierName     string  `json:"courier_name"`
	ReceiptNumber   *string `json:"receipt_number"`
	PackagePhotoURL string  `json:"package_photo_url"`
}

func (s *PackageService) Register(ctx context.Context, p domain.Principal, in RegisterPackageInput) (*domain.Package, error) {
	if _, err := s.units.GetByID(ctx, in.UnitID); err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("unit_id does not refer to an existing unit")
		}
		return nil, err
	}
	recipient, err := requireText("recipient_name", in.RecipientName, 100)
	if err != nil {
		return nil, err
	}
	courier, err := requireText("courier_name", in.CourierName, 50)
	if err != nil {
		return nil, err
	}
	receipt, err := optionalText("receipt_number", in.ReceiptNumber, 100)
	if err != nil {
		return nil, err
	}
	photo, err := validateURL("package_photo_url", in.PackagePhotoURL)
	if err != nil {
		return nil, err
	}
	pkg := &domain.Package{
		UnitID: in.UnitID, RecipientName: recipient, CourierName: courier, ReceiptNumber: receipt,
		PackagePhotoURL: photo, Status: domain.PackageWaitingPickup, ReceivedByStaffID: p.UserID,
	}
	if err := s.packages.Create(ctx, pkg); err != nil {
		return nil, err
	}
	return pkg, nil
}

func (s *PackageService) Collect(ctx context.Context, id string) (*domain.Package, error) {
	pkg, err := s.packages.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := pkg.Collect(s.clock.Now()); err != nil {
		return nil, err
	}
	if err := s.packages.Update(ctx, pkg); err != nil {
		return nil, err
	}
	return pkg, nil
}

func (s *PackageService) Get(ctx context.Context, p domain.Principal, id string) (*domain.Package, error) {
	pkg, err := s.packages.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, pkg.UnitID); err != nil {
		return nil, domain.NotFound("package")
	}
	return pkg, nil
}

func (s *PackageService) List(ctx context.Context, p domain.Principal, f domain.PackageFilter, pg domain.PageRequest) (domain.Page[domain.Package], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.Package]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && f.Status != domain.PackageWaitingPickup && f.Status != domain.PackageCollected {
		return domain.Page[domain.Package]{}, domain.Invalid("status filter is not valid")
	}
	return s.packages.List(ctx, f, pg)
}

type LaundryService struct {
	tx       domain.Transactor
	clock    domain.Clock
	orders   domain.LaundryOrderRepository
	invoices domain.InvoiceRepository
}

func NewLaundryService(tx domain.Transactor, clock domain.Clock, orders domain.LaundryOrderRepository, invoices domain.InvoiceRepository) *LaundryService {
	return &LaundryService{tx: tx, clock: clock, orders: orders, invoices: invoices}
}

type CreateLaundryInput struct {
	ServiceType domain.LaundryServiceType `json:"service_type"`
	WeightKg    *domain.Decimal           `json:"weight_kg"`
	ItemCount   *int                      `json:"item_count"`
	Notes       *string                   `json:"notes"`
}

func validateLaundryQuantity(t domain.LaundryServiceType, weight *domain.Decimal, items *int) error {
	if !t.Valid() {
		return domain.Invalid("service_type must be kiloan_cuci_setrika, kiloan_cuci_kering or satuan_dry_clean")
	}
	if t == domain.LaundryDryClean {
		if items == nil || *items <= 0 {
			return domain.Invalid("item_count is required for satuan_dry_clean")
		}
		if weight != nil {
			return domain.Invalid("weight_kg is not allowed for satuan_dry_clean")
		}
		return nil
	}
	if weight == nil || *weight <= 0 {
		return domain.Invalid("weight_kg is required for kiloan services")
	}
	if items != nil {
		return domain.Invalid("item_count is not allowed for kiloan services")
	}
	return nil
}

func (s *LaundryService) Create(ctx context.Context, p domain.Principal, in CreateLaundryInput) (*domain.LaundryOrder, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	if err := validateLaundryQuantity(in.ServiceType, in.WeightKg, in.ItemCount); err != nil {
		return nil, err
	}
	notes, err := optionalText("notes", in.Notes, 500)
	if err != nil {
		return nil, err
	}
	o := &domain.LaundryOrder{
		UnitID: unit, ServiceType: in.ServiceType, WeightKg: in.WeightKg, ItemCount: in.ItemCount,
		Status: domain.LaundryOrderPlaced, Notes: notes,
	}
	if err := s.orders.Create(ctx, o); err != nil {
		return nil, err
	}
	return o, nil
}

type UpdateLaundryInput struct {
	Status    *domain.LaundryStatus `json:"status"`
	WeightKg  *domain.Decimal       `json:"weight_kg"`
	ItemCount *int                  `json:"item_count"`
	TotalCost *domain.Decimal       `json:"total_cost"`
	Notes     *string               `json:"notes"`
}

func (s *LaundryService) Update(ctx context.Context, p domain.Principal, id string, in UpdateLaundryInput) (*domain.LaundryOrder, error) {
	var o *domain.LaundryOrder
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		var err error
		if o, err = s.orders.GetByID(ctx, id); err != nil {
			return err
		}
		if o.Status == domain.LaundryCompleted {
			return domain.InvalidState("a completed order cannot be modified")
		}
		if in.WeightKg != nil {
			o.WeightKg = in.WeightKg
		}
		if in.ItemCount != nil {
			o.ItemCount = in.ItemCount
		}
		if in.WeightKg != nil || in.ItemCount != nil {
			if err := validateLaundryQuantity(o.ServiceType, o.WeightKg, o.ItemCount); err != nil {
				return err
			}
		}
		if in.TotalCost != nil {
			if in.TotalCost.IsNegative() {
				return domain.Invalid("total_cost must not be negative")
			}
			o.TotalCost = *in.TotalCost
		}
		if notes, err := optionalText("notes", in.Notes, 500); err != nil {
			return err
		} else if in.Notes != nil {
			o.Notes = notes
		}
		if o.StaffID == nil {
			o.StaffID = &p.UserID
		}
		if in.Status != nil {
			if err := o.AdvanceTo(*in.Status, s.clock.Now()); err != nil {
				return err
			}
			if o.Status == domain.LaundryReadyForPickup && o.InvoiceID == nil {
				inv, err := issueInvoice(ctx, s.invoices, s.clock.Now(), o.UnitID, domain.InvoiceLaundry, o.TotalCost, 7)
				if err != nil {
					return err
				}
				o.InvoiceID = &inv.ID
			}
		}
		return s.orders.Update(ctx, o)
	})
	if err != nil {
		return nil, err
	}
	return o, nil
}

func (s *LaundryService) Get(ctx context.Context, p domain.Principal, id string) (*domain.LaundryOrder, error) {
	o, err := s.orders.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, o.UnitID); err != nil {
		return nil, domain.NotFound("laundry order")
	}
	return o, nil
}

func (s *LaundryService) List(ctx context.Context, p domain.Principal, f domain.LaundryFilter, pg domain.PageRequest) (domain.Page[domain.LaundryOrder], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.LaundryOrder]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.LaundryOrder]{}, domain.Invalid("status filter is not valid")
	}
	return s.orders.List(ctx, f, pg)
}

func (s *LaundryService) Report(ctx context.Context, from, to *domain.Date) (domain.LaundryReport, error) {
	now := s.clock.Now()
	start := domain.DateOf(time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC))
	end := today(s.clock)
	if from != nil {
		start = *from
	}
	if to != nil {
		end = *to
	}
	if end.Time().Before(start.Time()) {
		return domain.LaundryReport{}, domain.Invalid("to must not be before from")
	}
	return s.orders.Report(ctx, start, end)
}

const maxBookingAdvanceDays = 30

type FacilityService struct {
	clock      domain.Clock
	facilities domain.FacilityRepository
	bookings   domain.FacilityBookingRepository
}

func NewFacilityService(clock domain.Clock, facilities domain.FacilityRepository, bookings domain.FacilityBookingRepository) *FacilityService {
	return &FacilityService{clock: clock, facilities: facilities, bookings: bookings}
}

type FacilityInput struct {
	Name                string           `json:"name"`
	MaxCapacity         int              `json:"max_capacity"`
	OpenTime            domain.TimeOfDay `json:"open_time"`
	CloseTime           domain.TimeOfDay `json:"close_time"`
	SlotDurationMinutes int              `json:"slot_duration_minutes"`
	IsActive            *bool            `json:"is_active"`
}

func (s *FacilityService) CreateFacility(ctx context.Context, in FacilityInput) (*domain.Facility, error) {
	f := &domain.Facility{
		Name: in.Name, MaxCapacity: in.MaxCapacity, OpenTime: in.OpenTime, CloseTime: in.CloseTime,
		SlotDurationMinutes: in.SlotDurationMinutes, IsActive: true,
	}
	if in.IsActive != nil {
		f.IsActive = *in.IsActive
	}
	name, err := requireText("name", f.Name, 100)
	if err != nil {
		return nil, err
	}
	f.Name = name
	if err := f.Validate(); err != nil {
		return nil, err
	}
	if err := s.facilities.Create(ctx, f); err != nil {
		return nil, err
	}
	return f, nil
}

type UpdateFacilityInput struct {
	Name                *string           `json:"name"`
	MaxCapacity         *int              `json:"max_capacity"`
	OpenTime            *domain.TimeOfDay `json:"open_time"`
	CloseTime           *domain.TimeOfDay `json:"close_time"`
	SlotDurationMinutes *int              `json:"slot_duration_minutes"`
	IsActive            *bool             `json:"is_active"`
}

func (s *FacilityService) UpdateFacility(ctx context.Context, id string, in UpdateFacilityInput) (*domain.Facility, error) {
	f, err := s.facilities.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.Name != nil {
		if f.Name, err = requireText("name", *in.Name, 100); err != nil {
			return nil, err
		}
	}
	if in.MaxCapacity != nil {
		f.MaxCapacity = *in.MaxCapacity
	}
	if in.OpenTime != nil {
		f.OpenTime = *in.OpenTime
	}
	if in.CloseTime != nil {
		f.CloseTime = *in.CloseTime
	}
	if in.SlotDurationMinutes != nil {
		f.SlotDurationMinutes = *in.SlotDurationMinutes
	}
	if in.IsActive != nil {
		f.IsActive = *in.IsActive
	}
	if err := f.Validate(); err != nil {
		return nil, err
	}
	if err := s.facilities.Update(ctx, f); err != nil {
		return nil, err
	}
	return f, nil
}

func (s *FacilityService) ListFacilities(ctx context.Context, p domain.Principal) ([]domain.Facility, error) {
	return s.facilities.List(ctx, p.Role != domain.RoleAdmin)
}

func (s *FacilityService) GetFacility(ctx context.Context, p domain.Principal, id string) (*domain.Facility, error) {
	f, err := s.facilities.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !f.IsActive && p.Role != domain.RoleAdmin {
		return nil, domain.NotFound("facility")
	}
	return f, nil
}

type BookFacilityInput struct {
	FacilityID  string           `json:"facility_id"`
	BookingDate domain.Date      `json:"booking_date"`
	StartTime   domain.TimeOfDay `json:"start_time"`
	EndTime     domain.TimeOfDay `json:"end_time"`
}

func (s *FacilityService) Book(ctx context.Context, p domain.Principal, in BookFacilityInput) (*domain.FacilityBooking, error) {
	f, err := s.facilities.GetByID(ctx, in.FacilityID)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("facility_id does not refer to an existing facility")
		}
		return nil, err
	}
	if !f.IsActive {
		return nil, domain.InvalidState("facility is not available for booking")
	}
	if in.BookingDate.IsZero() {
		return nil, domain.Invalid("booking_date is required")
	}
	if err := f.ValidateSlot(in.StartTime, in.EndTime); err != nil {
		return nil, err
	}
	now := s.clock.Now()
	day := today(s.clock)
	if in.BookingDate.Time().Before(day.Time()) {
		return nil, domain.Invalid("booking_date must not be in the past")
	}
	if in.BookingDate.Time().After(day.Time().AddDate(0, 0, maxBookingAdvanceDays)) {
		return nil, domain.Invalid("bookings can be made at most %d days ahead", maxBookingAdvanceDays)
	}
	if in.BookingDate.Time().Equal(day.Time()) && in.StartTime.Minutes() <= now.Hour()*60+now.Minute() {
		return nil, domain.Invalid("start_time has already passed")
	}
	b := &domain.FacilityBooking{
		FacilityID: f.ID, UserID: p.UserID, BookingDate: in.BookingDate,
		StartTime: in.StartTime, EndTime: in.EndTime, Status: domain.BookingConfirmed,
	}
	if err := s.bookings.Create(ctx, b); err != nil {
		if domain.IsKind(err, domain.KindConflict) {
			return nil, domain.Conflict("the selected time slot is already booked")
		}
		return nil, err
	}
	return b, nil
}

func (s *FacilityService) CancelBooking(ctx context.Context, p domain.Principal, id string) (*domain.FacilityBooking, error) {
	b, err := s.bookings.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if p.Role == domain.RoleResident && b.UserID != p.UserID {
		return nil, domain.NotFound("facility booking")
	}
	if err := b.Cancel(); err != nil {
		return nil, err
	}
	if err := s.bookings.Update(ctx, b); err != nil {
		return nil, err
	}
	return b, nil
}

func (s *FacilityService) ListBookings(ctx context.Context, p domain.Principal, f domain.BookingFilter, pg domain.PageRequest) (domain.Page[domain.FacilityBooking], error) {
	if p.Role == domain.RoleResident {
		f.UserID = p.UserID
	}
	return s.bookings.List(ctx, f, pg)
}
