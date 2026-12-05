package domain

import (
	"context"
	"time"
)

// ============================================================================
// MODULE 4: MAINTENANCE (maintenance_tickets)
// ============================================================================

type TicketCategory string

const (
	CategoryPlumbing   TicketCategory = "plumbing"
	CategoryElectrical TicketCategory = "electrical"
	CategoryHVAC       TicketCategory = "hvac"
	CategoryNoIssue    TicketCategory = "no issue"
)

func (c TicketCategory) Valid() bool {
	switch c {
	case CategoryPlumbing, CategoryElectrical, CategoryHVAC, CategoryNoIssue:
		return true
	}
	return false
}

type TicketPriority string

const (
	PriorityLow    TicketPriority = "low"
	PriorityMedium TicketPriority = "medium"
	PriorityHigh   TicketPriority = "high"
	PriorityUrgent TicketPriority = "urgent"
)

func (p TicketPriority) Valid() bool {
	switch p {
	case PriorityLow, PriorityMedium, PriorityHigh, PriorityUrgent:
		return true
	}
	return false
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

type MaintenanceTicket struct {
	ID                   string         `json:"id"`
	UnitID               *int           `json:"unit_id"`
	ReportedBy           string         `json:"reported_by"`
	AssignedTechnicianID *string        `json:"assigned_technician_id"`
	Category             TicketCategory `json:"category"`
	Title                string         `json:"title"`
	Description          string         `json:"description"`
	PhotoURL             *string        `json:"photo_url"`
	Priority             TicketPriority `json:"priority"`
	Status               TicketStatus   `json:"status"`
	ResolutionNotes      *string        `json:"resolution_notes"`
	CreatedAt            time.Time      `json:"created_at"`
	ResolvedAt           *time.Time     `json:"resolved_at"`
}

func (t MaintenanceTicket) CanAssign() error {
	if t.Status != TicketOpen {
		return InvalidState("only open tickets can be assigned")
	}
	return nil
}

func (t MaintenanceTicket) CanTransitionTo(next TicketStatus) error {
	switch t.Status {
	case TicketAssigned:
		if next == TicketInProgress || next == TicketResolved {
			return nil
		}
	case TicketInProgress:
		if next == TicketResolved {
			return nil
		}
	case TicketResolved:
		if next == TicketClosed {
			return nil
		}
	}
	return InvalidState("cannot transition ticket from %s to %s", t.Status, next)
}

type TicketFilter struct {
	Status               *TicketStatus
	Priority             *TicketPriority
	Category             *TicketCategory
	UnitID               *int
	ReportedBy           *string
	AssignedTechnicianID *string
}

type TicketRepository interface {
	List(ctx context.Context, f TicketFilter, p PageRequest) (Page[MaintenanceTicket], error)
	GetByID(ctx context.Context, id string) (MaintenanceTicket, error)
	Create(ctx context.Context, t MaintenanceTicket) (MaintenanceTicket, error)
	Update(ctx context.Context, t MaintenanceTicket) (MaintenanceTicket, error)
	NextID(ctx context.Context) (string, error)
}

// ============================================================================
// MODULE 5: PINJEM TEMPAT (facilities, facility_bookings)
// ============================================================================

type Facility struct {
	ID                  string    `json:"id"`
	Name                string    `json:"name"`
	MaxCapacity         int       `json:"max_capacity"`
	OpenTime            TimeOfDay `json:"open_time"`
	CloseTime           TimeOfDay `json:"close_time"`
	SlotDurationMinutes int       `json:"slot_duration_minutes"`
	IsActive            bool      `json:"is_active"`
}

type BookingStatus string

const (
	BookingConfirmed BookingStatus = "confirmed"
	BookingCompleted BookingStatus = "completed"
	BookingCancelled BookingStatus = "cancelled"
)

func (s BookingStatus) Valid() bool {
	return s == BookingConfirmed || s == BookingCompleted || s == BookingCancelled
}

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

func (b FacilityBooking) CanCancel() error {
	if b.Status != BookingConfirmed {
		return InvalidState("only confirmed bookings can be cancelled")
	}
	return nil
}

func (b FacilityBooking) CanComplete() error {
	if b.Status != BookingConfirmed {
		return InvalidState("only confirmed bookings can be marked completed")
	}
	return nil
}

type FacilityFilter struct {
	IsActive *bool
	Query    string
}

type BookingFilter struct {
	FacilityID  *string
	UserID      *string
	BookingDate *Date
	Status      *BookingStatus
}

type FacilityRepository interface {
	List(ctx context.Context, f FacilityFilter, p PageRequest) (Page[Facility], error)
	GetByID(ctx context.Context, id string) (Facility, error)
	Create(ctx context.Context, fac Facility) (Facility, error)
	Update(ctx context.Context, fac Facility) (Facility, error)
	NextID(ctx context.Context) (string, error)
}

type BookingRepository interface {
	List(ctx context.Context, f BookingFilter, p PageRequest) (Page[FacilityBooking], error)
	GetByID(ctx context.Context, id string) (FacilityBooking, error)
	CountOverlapping(ctx context.Context, facilityID string, date Date, start, end TimeOfDay) (int, error)
	ListConfirmedByDate(ctx context.Context, facilityID string, date Date) ([]FacilityBooking, error)
	Create(ctx context.Context, b FacilityBooking) (FacilityBooking, error)
	Update(ctx context.Context, b FacilityBooking) (FacilityBooking, error)
	NextID(ctx context.Context) (string, error)
}
