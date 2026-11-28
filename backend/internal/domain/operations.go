package domain

import (
	"context"
	"time"
)

type PackageStatus string

const (
	PackageWaitingPickup PackageStatus = "waiting_pickup"
	PackageCollected     PackageStatus = "collected"
)

type Package struct {
	ID                string        `json:"id"`
	UnitID            string        `json:"unit_id"`
	RecipientName     string        `json:"recipient_name"`
	CourierName       string        `json:"courier_name"`
	ReceiptNumber     *string       `json:"receipt_number"`
	PackagePhotoURL   string        `json:"package_photo_url"`
	Status            PackageStatus `json:"status"`
	ReceivedByStaffID string        `json:"received_by_staff_id"`
	CollectedAt       *time.Time    `json:"collected_at"`
	ReceivedAt        time.Time     `json:"received_at"`
}

func (p *Package) Collect(now time.Time) error {
	if p.Status == PackageCollected {
		return InvalidState("package has already been collected")
	}
	p.Status = PackageCollected
	p.CollectedAt = &now
	return nil
}

type PackageFilter struct {
	UnitID string
	Status PackageStatus
	Search string
}

type PackageRepository interface {
	Create(ctx context.Context, p *Package) error
	GetByID(ctx context.Context, id string) (*Package, error)
	Update(ctx context.Context, p *Package) error
	List(ctx context.Context, f PackageFilter, p PageRequest) (Page[Package], error)
}

type LaundryServiceType string

const (
	LaundryCuciSetrika LaundryServiceType = "kiloan_cuci_setrika"
	LaundryCuciKering  LaundryServiceType = "kiloan_cuci_kering"
	LaundryDryClean    LaundryServiceType = "satuan_dry_clean"
)

func (t LaundryServiceType) Valid() bool {
	return t == LaundryCuciSetrika || t == LaundryCuciKering || t == LaundryDryClean
}

type LaundryStatus string

const (
	LaundryOrderPlaced    LaundryStatus = "order_placed"
	LaundryReceived       LaundryStatus = "received"
	LaundryWashing        LaundryStatus = "washing"
	LaundryIroning        LaundryStatus = "ironing"
	LaundryReadyForPickup LaundryStatus = "ready_for_pickup"
	LaundryCompleted      LaundryStatus = "completed"
)

var laundryFlow = []LaundryStatus{
	LaundryOrderPlaced, LaundryReceived, LaundryWashing, LaundryIroning, LaundryReadyForPickup, LaundryCompleted,
}

func (s LaundryStatus) Valid() bool {
	for _, v := range laundryFlow {
		if v == s {
			return true
		}
	}
	return false
}

func (s LaundryStatus) CanTransitionTo(next LaundryStatus) bool {
	for i, v := range laundryFlow {
		if v != s || i+1 >= len(laundryFlow) {
			continue
		}
		if laundryFlow[i+1] == next {
			return true
		}
	}
	return false
}

type LaundryOrder struct {
	ID          string             `json:"id"`
	UnitID      string             `json:"unit_id"`
	StaffID     *string            `json:"staff_id"`
	InvoiceID   *string            `json:"invoice_id"`
	ServiceType LaundryServiceType `json:"service_type"`
	WeightKg    *Decimal           `json:"weight_kg"`
	ItemCount   *int               `json:"item_count"`
	TotalCost   Decimal            `json:"total_cost"`
	Status      LaundryStatus      `json:"status"`
	Notes       *string            `json:"notes"`
	CreatedAt   time.Time          `json:"created_at"`
	CompletedAt *time.Time         `json:"completed_at"`
}

func (o *LaundryOrder) AdvanceTo(next LaundryStatus, now time.Time) error {
	if !next.Valid() {
		return Invalid("unknown laundry status %q", next)
	}
	if !o.Status.CanTransitionTo(next) {
		return InvalidState("laundry order cannot move from %s to %s", o.Status, next)
	}
	if next == LaundryReadyForPickup && o.TotalCost <= 0 {
		return InvalidState("total cost must be set before the order is ready for pickup")
	}
	o.Status = next
	if next == LaundryCompleted {
		o.CompletedAt = &now
	}
	return nil
}

type LaundryFilter struct {
	UnitID string
	Status LaundryStatus
	From   *Date
	To     *Date
}

type LaundryReport struct {
	TotalOrders int                   `json:"total_orders"`
	Revenue     Decimal               `json:"revenue"`
	ByStatus    map[LaundryStatus]int `json:"by_status"`
}

type LaundryOrderRepository interface {
	Create(ctx context.Context, o *LaundryOrder) error
	GetByID(ctx context.Context, id string) (*LaundryOrder, error)
	Update(ctx context.Context, o *LaundryOrder) error
	List(ctx context.Context, f LaundryFilter, p PageRequest) (Page[LaundryOrder], error)
	Report(ctx context.Context, from, to Date) (LaundryReport, error)
	CountByStatusOn(ctx context.Context, day Date) (map[LaundryStatus]int, error)
}

type Facility struct {
	ID                  string    `json:"id"`
	Name                string    `json:"name"`
	MaxCapacity         int       `json:"max_capacity"`
	OpenTime            TimeOfDay `json:"open_time"`
	CloseTime           TimeOfDay `json:"close_time"`
	SlotDurationMinutes int       `json:"slot_duration_minutes"`
	IsActive            bool      `json:"is_active"`
}

func (f Facility) Validate() error {
	if f.Name == "" {
		return Invalid("name is required")
	}
	if f.MaxCapacity <= 0 {
		return Invalid("max_capacity must be greater than zero")
	}
	if f.SlotDurationMinutes <= 0 {
		return Invalid("slot_duration_minutes must be greater than zero")
	}
	if f.CloseTime.Minutes() <= f.OpenTime.Minutes() {
		return Invalid("close_time must be after open_time")
	}
	return nil
}

func (f Facility) ValidateSlot(start, end TimeOfDay) error {
	s, e := start.Minutes(), end.Minutes()
	if e <= s {
		return Invalid("end_time must be after start_time")
	}
	if s < f.OpenTime.Minutes() || e > f.CloseTime.Minutes() {
		return Invalid("booking must be within operating hours %s-%s", f.OpenTime, f.CloseTime)
	}
	if (s-f.OpenTime.Minutes())%f.SlotDurationMinutes != 0 || (e-s)%f.SlotDurationMinutes != 0 {
		return Invalid("booking must align with %d-minute slots", f.SlotDurationMinutes)
	}
	return nil
}

type FacilityRepository interface {
	Create(ctx context.Context, f *Facility) error
	GetByID(ctx context.Context, id string) (*Facility, error)
	Update(ctx context.Context, f *Facility) error
	List(ctx context.Context, onlyActive bool) ([]Facility, error)
}

type BookingStatus string

const (
	BookingConfirmed BookingStatus = "confirmed"
	BookingCancelled BookingStatus = "cancelled"
	BookingCompleted BookingStatus = "completed"
)

type FacilityBooking struct {
	ID          string        `json:"id"`
	FacilityID  string        `json:"facility_id"`
	UserID      string        `json:"user_id"`
	BookingDate Date          `json:"booking_date"`
	StartTime   TimeOfDay     `json:"start_time"`
	EndTime     TimeOfDay     `json:"end_time"`
	Status      BookingStatus `json:"status"`
	CreatedAt   time.Time     `json:"created_at"`
}

func (b *FacilityBooking) Cancel() error {
	if b.Status != BookingConfirmed {
		return InvalidState("only confirmed bookings can be cancelled")
	}
	b.Status = BookingCancelled
	return nil
}

type BookingFilter struct {
	FacilityID string
	UserID     string
	Status     BookingStatus
	Date       *Date
}

type FacilityBookingRepository interface {
	// Create returns a Conflict error when the slot overlaps a confirmed booking.
	Create(ctx context.Context, b *FacilityBooking) error
	GetByID(ctx context.Context, id string) (*FacilityBooking, error)
	Update(ctx context.Context, b *FacilityBooking) error
	List(ctx context.Context, f BookingFilter, p PageRequest) (Page[FacilityBooking], error)
}

type MaintenanceCategory string

const (
	CategoryPlumbing       MaintenanceCategory = "plumbing"
	CategoryElectrical     MaintenanceCategory = "electrical"
	CategoryAirConditioner MaintenanceCategory = "air_conditioner"
	CategoryCivilStructure MaintenanceCategory = "civil_structure"
)

func (c MaintenanceCategory) Valid() bool {
	switch c {
	case CategoryPlumbing, CategoryElectrical, CategoryAirConditioner, CategoryCivilStructure:
		return true
	}
	return false
}

type Priority string

const (
	PriorityLow    Priority = "low"
	PriorityMedium Priority = "medium"
	PriorityHigh   Priority = "high"
	PriorityUrgent Priority = "urgent"
)

func (p Priority) Valid() bool {
	return p == PriorityLow || p == PriorityMedium || p == PriorityHigh || p == PriorityUrgent
}

type TicketStatus string

const (
	TicketOpen       TicketStatus = "open"
	TicketAssigned   TicketStatus = "assigned"
	TicketInProgress TicketStatus = "in_progress"
	TicketResolved   TicketStatus = "resolved"
	TicketClosed     TicketStatus = "closed"
)

func (s TicketStatus) Valid() bool {
	switch s {
	case TicketOpen, TicketAssigned, TicketInProgress, TicketResolved, TicketClosed:
		return true
	}
	return false
}

func (s TicketStatus) CanTransitionTo(next TicketStatus) bool {
	switch s {
	case TicketOpen:
		return next == TicketAssigned || next == TicketClosed
	case TicketAssigned:
		return next == TicketInProgress || next == TicketAssigned || next == TicketClosed
	case TicketInProgress:
		return next == TicketResolved || next == TicketClosed
	case TicketResolved:
		return next == TicketClosed || next == TicketInProgress
	}
	return false
}

type MaintenanceTicket struct {
	ID                   string              `json:"id"`
	UnitID               *string             `json:"unit_id"`
	ReportedBy           string              `json:"reported_by"`
	AssignedTechnicianID *string             `json:"assigned_technician_id"`
	Category             MaintenanceCategory `json:"category"`
	Title                string              `json:"title"`
	Description          string              `json:"description"`
	PhotoURL             *string             `json:"photo_url"`
	Priority             Priority            `json:"priority"`
	Status               TicketStatus        `json:"status"`
	ResolutionNotes      *string             `json:"resolution_notes"`
	CreatedAt            time.Time           `json:"created_at"`
	ResolvedAt           *time.Time          `json:"resolved_at"`
}

func (t *MaintenanceTicket) Assign(technicianID string) error {
	if !t.Status.CanTransitionTo(TicketAssigned) {
		return InvalidState("ticket in status %s cannot be assigned", t.Status)
	}
	t.AssignedTechnicianID = &technicianID
	t.Status = TicketAssigned
	return nil
}

func (t *MaintenanceTicket) MoveTo(next TicketStatus, now time.Time) error {
	if !next.Valid() {
		return Invalid("unknown ticket status %q", next)
	}
	if !t.Status.CanTransitionTo(next) {
		return InvalidState("ticket cannot move from %s to %s", t.Status, next)
	}
	if next != TicketOpen && t.AssignedTechnicianID == nil && next != TicketClosed {
		return InvalidState("ticket must be assigned to a technician first")
	}
	t.Status = next
	if next == TicketResolved {
		t.ResolvedAt = &now
	}
	return nil
}

type TicketFilter struct {
	UnitID       string
	ReportedBy   string
	TechnicianID string
	Status       TicketStatus
	Priority     Priority
	Category     MaintenanceCategory
}

type TicketStats struct {
	Open       int `json:"open"`
	Assigned   int `json:"assigned"`
	InProgress int `json:"in_progress"`
	Resolved   int `json:"resolved"`
	Urgent     int `json:"urgent"`
}

type MaintenanceTicketRepository interface {
	Create(ctx context.Context, t *MaintenanceTicket) error
	GetByID(ctx context.Context, id string) (*MaintenanceTicket, error)
	Update(ctx context.Context, t *MaintenanceTicket) error
	List(ctx context.Context, f TicketFilter, p PageRequest) (Page[MaintenanceTicket], error)
	Stats(ctx context.Context, technicianID string) (TicketStats, error)
}

type VisitorStatus string

const (
	VisitorActive    VisitorStatus = "active"
	VisitorCheckedIn VisitorStatus = "checked_in"
	VisitorCompleted VisitorStatus = "completed"
	VisitorExpired   VisitorStatus = "expired"
)

type VisitorPass struct {
	ID            string        `json:"id"`
	UnitID        string        `json:"unit_id"`
	VisitorName   string        `json:"visitor_name"`
	VisitorPhone  *string       `json:"visitor_phone"`
	VehicleNumber *string       `json:"vehicle_number"`
	PassCode      string        `json:"pass_code"`
	ValidDate     Date          `json:"valid_date"`
	CheckInTime   *time.Time    `json:"check_in_time"`
	CheckOutTime  *time.Time    `json:"check_out_time"`
	Status        VisitorStatus `json:"status"`
	CreatedAt     time.Time     `json:"created_at"`
}

func (v *VisitorPass) CheckIn(now time.Time) error {
	if v.Status != VisitorActive {
		return InvalidState("visitor pass is %s and cannot check in", v.Status)
	}
	if !DateOf(now).Time().Equal(v.ValidDate.Time()) {
		return InvalidState("visitor pass is only valid on %s", v.ValidDate)
	}
	v.Status = VisitorCheckedIn
	v.CheckInTime = &now
	return nil
}

func (v *VisitorPass) CheckOut(now time.Time) error {
	if v.Status != VisitorCheckedIn {
		return InvalidState("visitor pass is %s and cannot check out", v.Status)
	}
	v.Status = VisitorCompleted
	v.CheckOutTime = &now
	return nil
}

func (v *VisitorPass) Cancel() error {
	if v.Status != VisitorActive {
		return InvalidState("only active visitor passes can be cancelled")
	}
	v.Status = VisitorExpired
	return nil
}

type VisitorFilter struct {
	UnitID string
	Status VisitorStatus
	Date   *Date
}

type VisitorPassRepository interface {
	Create(ctx context.Context, v *VisitorPass) error
	GetByID(ctx context.Context, id string) (*VisitorPass, error)
	GetByCode(ctx context.Context, code string) (*VisitorPass, error)
	Update(ctx context.Context, v *VisitorPass) error
	List(ctx context.Context, f VisitorFilter, p PageRequest) (Page[VisitorPass], error)
	ExpireBefore(ctx context.Context, day Date) (int, error)
	CountByStatusOn(ctx context.Context, day Date) (map[VisitorStatus]int, error)
}

type VehicleType string

const (
	VehicleCar        VehicleType = "car"
	VehicleMotorcycle VehicleType = "motorcycle"
)

func (t VehicleType) Valid() bool { return t == VehicleCar || t == VehicleMotorcycle }

type ParkingSlot struct {
	ID          string      `json:"id"`
	SlotCode    string      `json:"slot_code"`
	Zone        string      `json:"zone"`
	VehicleType VehicleType `json:"vehicle_type"`
	IsOccupied  bool        `json:"is_occupied"`
}

type ParkingSlotFilter struct {
	Zone        string
	VehicleType VehicleType
	Occupied    *bool
}

type ParkingSlotRepository interface {
	Create(ctx context.Context, s *ParkingSlot) error
	GetByID(ctx context.Context, id string) (*ParkingSlot, error)
	Update(ctx context.Context, s *ParkingSlot) error
	List(ctx context.Context, f ParkingSlotFilter, p PageRequest) (Page[ParkingSlot], error)
}

type VehicleStatus string

const (
	VehicleActive   VehicleStatus = "active"
	VehicleInactive VehicleStatus = "inactive"
)

type Vehicle struct {
	ID            string        `json:"id"`
	UnitID        string        `json:"unit_id"`
	ParkingSlotID *string       `json:"parking_slot_id"`
	PlateNumber   string        `json:"plate_number"`
	VehicleType   VehicleType   `json:"vehicle_type"`
	BrandModel    *string       `json:"brand_model"`
	Status        VehicleStatus `json:"status"`
	CreatedAt     time.Time     `json:"created_at"`
}

type VehicleFilter struct {
	UnitID string
	Status VehicleStatus
	Plate  string
}

type VehicleRepository interface {
	Create(ctx context.Context, v *Vehicle) error
	GetByID(ctx context.Context, id string) (*Vehicle, error)
	GetByPlate(ctx context.Context, plate string) (*Vehicle, error)
	Update(ctx context.Context, v *Vehicle) error
	List(ctx context.Context, f VehicleFilter, p PageRequest) (Page[Vehicle], error)
}

type PermitType string

const (
	PermitMovingIn   PermitType = "moving_in"
	PermitMovingOut  PermitType = "moving_out"
	PermitRenovation PermitType = "renovation"
)

func (t PermitType) Valid() bool {
	return t == PermitMovingIn || t == PermitMovingOut || t == PermitRenovation
}

type PermitStatus string

const (
	PermitSubmitted       PermitStatus = "submitted"
	PermitApproved        PermitStatus = "approved"
	PermitRejected        PermitStatus = "rejected"
	PermitInProgress      PermitStatus = "in_progress"
	PermitCompleted       PermitStatus = "completed"
	PermitDepositRefunded PermitStatus = "deposit_refunded"
)

func (s PermitStatus) Valid() bool {
	switch s {
	case PermitSubmitted, PermitApproved, PermitRejected, PermitInProgress, PermitCompleted, PermitDepositRefunded:
		return true
	}
	return false
}

func (s PermitStatus) CanTransitionTo(next PermitStatus) bool {
	switch s {
	case PermitSubmitted:
		return next == PermitApproved || next == PermitRejected
	case PermitApproved:
		return next == PermitInProgress
	case PermitInProgress:
		return next == PermitCompleted
	case PermitCompleted:
		return next == PermitDepositRefunded
	}
	return false
}

type Permit struct {
	ID               string       `json:"id"`
	UnitID           string       `json:"unit_id"`
	Type             PermitType   `json:"permit_type"`
	StartDate        Date         `json:"start_date"`
	EndDate          Date         `json:"end_date"`
	ContractorName   *string      `json:"contractor_name"`
	WorkerCount      int          `json:"worker_count"`
	DepositAmount    Decimal      `json:"deposit_amount"`
	DepositInvoiceID *string      `json:"deposit_invoice_id"`
	Status           PermitStatus `json:"status"`
	Notes            *string      `json:"notes"`
	CreatedAt        time.Time    `json:"created_at"`
}

type PermitFilter struct {
	UnitID string
	Status PermitStatus
}

type PermitRepository interface {
	Create(ctx context.Context, p *Permit) error
	GetByID(ctx context.Context, id string) (*Permit, error)
	Update(ctx context.Context, p *Permit) error
	List(ctx context.Context, f PermitFilter, p PageRequest) (Page[Permit], error)
}

type AlertType string

const (
	AlertMedical        AlertType = "medical"
	AlertFire           AlertType = "fire"
	AlertSecurityThreat AlertType = "security_threat"
)

func (t AlertType) Valid() bool {
	return t == AlertMedical || t == AlertFire || t == AlertSecurityThreat
}

type AlertStatus string

const (
	AlertTriggered  AlertStatus = "triggered"
	AlertResponding AlertStatus = "responding"
	AlertResolved   AlertStatus = "resolved"
	AlertFalseAlarm AlertStatus = "false_alarm"
)

func (s AlertStatus) Valid() bool {
	return s == AlertTriggered || s == AlertResponding || s == AlertResolved || s == AlertFalseAlarm
}

func (s AlertStatus) IsActive() bool { return s == AlertTriggered || s == AlertResponding }

type EmergencyAlert struct {
	ID          string      `json:"id"`
	UnitID      string      `json:"unit_id"`
	TriggeredBy string      `json:"triggered_by"`
	AlertType   AlertType   `json:"alert_type"`
	Status      AlertStatus `json:"status"`
	HandledBy   *string     `json:"handled_by"`
	CreatedAt   time.Time   `json:"created_at"`
	ResolvedAt  *time.Time  `json:"resolved_at"`
}

func (a *EmergencyAlert) Update(status AlertStatus, handler string, now time.Time) error {
	if !status.Valid() {
		return Invalid("unknown alert status %q", status)
	}
	if !a.Status.IsActive() {
		return InvalidState("alert is already %s", a.Status)
	}
	if status == AlertTriggered {
		return InvalidState("alert cannot return to triggered")
	}
	a.Status = status
	a.HandledBy = &handler
	if !status.IsActive() {
		a.ResolvedAt = &now
	}
	return nil
}

type AlertFilter struct {
	UnitID      string
	TriggeredBy string
	Status      AlertStatus
	ActiveOnly  bool
}

type EmergencyAlertRepository interface {
	Create(ctx context.Context, a *EmergencyAlert) error
	GetByID(ctx context.Context, id string) (*EmergencyAlert, error)
	Update(ctx context.Context, a *EmergencyAlert) error
	List(ctx context.Context, f AlertFilter, p PageRequest) (Page[EmergencyAlert], error)
	CountActive(ctx context.Context) (int, error)
}

type LostFoundType string

const (
	ItemLost  LostFoundType = "lost"
	ItemFound LostFoundType = "found"
)

type ItemCategory string

const (
	ItemElectronics ItemCategory = "electronics"
	ItemWalletCard  ItemCategory = "wallet_card"
	ItemKeys        ItemCategory = "keys"
	ItemAccessories ItemCategory = "accessories"
	ItemOthers      ItemCategory = "others"
)

func (c ItemCategory) Valid() bool {
	switch c {
	case ItemElectronics, ItemWalletCard, ItemKeys, ItemAccessories, ItemOthers:
		return true
	}
	return false
}

type LostFoundStatus string

const (
	LostFoundOpen    LostFoundStatus = "open"
	LostFoundClaimed LostFoundStatus = "claimed"
	LostFoundClosed  LostFoundStatus = "closed"
)

type LostFoundItem struct {
	ID            string          `json:"id"`
	ReportedBy    string          `json:"reported_by"`
	Type          LostFoundType   `json:"type"`
	ItemName      string          `json:"item_name"`
	Category      ItemCategory    `json:"category"`
	LocationFound string          `json:"location_found"`
	PhotoURL      *string         `json:"photo_url"`
	Status        LostFoundStatus `json:"status"`
	ClaimedBy     *string         `json:"claimed_by"`
	ClaimedAt     *time.Time      `json:"claimed_at"`
	CreatedAt     time.Time       `json:"created_at"`
}

func (i *LostFoundItem) Claim(userID string, now time.Time) error {
	if i.Status != LostFoundOpen {
		return InvalidState("item is %s and cannot be claimed", i.Status)
	}
	if i.ReportedBy == userID {
		return InvalidState("you cannot claim an item you reported")
	}
	i.Status = LostFoundClaimed
	i.ClaimedBy = &userID
	i.ClaimedAt = &now
	return nil
}

type LostFoundFilter struct {
	Type     LostFoundType
	Category ItemCategory
	Status   LostFoundStatus
	Search   string
}

type LostFoundRepository interface {
	Create(ctx context.Context, i *LostFoundItem) error
	GetByID(ctx context.Context, id string) (*LostFoundItem, error)
	Update(ctx context.Context, i *LostFoundItem) error
	List(ctx context.Context, f LostFoundFilter, p PageRequest) (Page[LostFoundItem], error)
}

type AnnouncementCategory string

const (
	AnnouncementMaintenance AnnouncementCategory = "maintenance"
	AnnouncementEvent       AnnouncementCategory = "event"
	AnnouncementEmergency   AnnouncementCategory = "emergency"
	AnnouncementGeneral     AnnouncementCategory = "general"
)

func (c AnnouncementCategory) Valid() bool {
	return c == AnnouncementMaintenance || c == AnnouncementEvent || c == AnnouncementEmergency || c == AnnouncementGeneral
}

type Announcement struct {
	ID          string               `json:"id"`
	AuthorID    string               `json:"author_id"`
	Title       string               `json:"title"`
	Content     string               `json:"content"`
	Category    AnnouncementCategory `json:"category"`
	IsPublished bool                 `json:"is_published"`
	CreatedAt   time.Time            `json:"created_at"`
}

type AnnouncementFilter struct {
	Category      AnnouncementCategory
	PublishedOnly bool
}

type AnnouncementRepository interface {
	Create(ctx context.Context, a *Announcement) error
	GetByID(ctx context.Context, id string) (*Announcement, error)
	Update(ctx context.Context, a *Announcement) error
	List(ctx context.Context, f AnnouncementFilter, p PageRequest) (Page[Announcement], error)
}
