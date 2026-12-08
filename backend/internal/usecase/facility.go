package usecase

import (
	"context"
	"fmt"

	"residence-operations/api/internal/domain"
)

type FacilityService struct {
	tx         domain.Transactor
	clock      domain.Clock
	facilities domain.FacilityRepository
	bookings   domain.BookingRepository
}

func NewFacilityService(
	tx domain.Transactor,
	clock domain.Clock,
	facilities domain.FacilityRepository,
	bookings domain.BookingRepository,
) *FacilityService {
	return &FacilityService{tx: tx, clock: clock, facilities: facilities, bookings: bookings}
}

func (s *FacilityService) ListFacilities(ctx context.Context, f domain.FacilityFilter, p domain.PageRequest) (domain.Page[domain.Facility], error) {
	return s.facilities.List(ctx, f, p)
}

func (s *FacilityService) GetFacility(ctx context.Context, id string) (domain.Facility, error) {
	return s.facilities.GetByID(ctx, id)
}

type FacilityInput struct {
	Name                string           `json:"name"`
	MaxCapacity         int              `json:"max_capacity"`
	OpenTime            domain.TimeOfDay `json:"open_time"`
	CloseTime           domain.TimeOfDay `json:"close_time"`
	SlotDurationMinutes int              `json:"slot_duration_minutes"`
	IsActive            *bool            `json:"is_active"`
}

func (s *FacilityService) CreateFacility(ctx context.Context, in FacilityInput) (domain.Facility, error) {
	name, err := requireText("name", in.Name, 150)
	if err != nil {
		return domain.Facility{}, err
	}
	if in.MaxCapacity <= 0 {
		return domain.Facility{}, domain.Invalid("max_capacity must be > 0")
	}
	if in.SlotDurationMinutes <= 0 {
		in.SlotDurationMinutes = 60
	}
	if in.CloseTime.Minutes() <= in.OpenTime.Minutes() {
		return domain.Facility{}, domain.Invalid("close_time must be after open_time")
	}
	dup, err := s.facilities.ExistsByName(ctx, name, "")
	if err != nil {
		return domain.Facility{}, err
	}
	if dup {
		return domain.Facility{}, domain.Conflict("fasilitas %s sudah terdaftar", name)
	}
	isActive := true
	if in.IsActive != nil {
		isActive = *in.IsActive
	}
	var out domain.Facility
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, err := s.facilities.NextID(ctx)
		if err != nil {
			return err
		}
		fac, err := s.facilities.Create(ctx, domain.Facility{
			ID:                  id,
			Name:                name,
			MaxCapacity:         in.MaxCapacity,
			OpenTime:            in.OpenTime,
			CloseTime:           in.CloseTime,
			SlotDurationMinutes: in.SlotDurationMinutes,
			IsActive:            isActive,
		})
		if err != nil {
			return err
		}
		out = fac
		return nil
	})
	return out, err
}

func (s *FacilityService) UpdateFacility(ctx context.Context, id string, in FacilityInput) (domain.Facility, error) {
	fac, err := s.facilities.GetByID(ctx, id)
	if err != nil {
		return domain.Facility{}, err
	}
	if in.Name != "" {
		name, err := requireText("name", in.Name, 150)
		if err != nil {
			return domain.Facility{}, err
		}
		fac.Name = name
	}
	if in.MaxCapacity > 0 {
		fac.MaxCapacity = in.MaxCapacity
	}
	if in.OpenTime != "" {
		fac.OpenTime = in.OpenTime
	}
	if in.CloseTime != "" {
		fac.CloseTime = in.CloseTime
	}
	if in.SlotDurationMinutes > 0 {
		fac.SlotDurationMinutes = in.SlotDurationMinutes
	}
	if in.IsActive != nil {
		fac.IsActive = *in.IsActive
	}
	if fac.CloseTime.Minutes() <= fac.OpenTime.Minutes() {
		return domain.Facility{}, domain.Invalid("close_time must be after open_time")
	}
	dup, err := s.facilities.ExistsByName(ctx, fac.Name, fac.ID)
	if err != nil {
		return domain.Facility{}, err
	}
	if dup {
		return domain.Facility{}, domain.Conflict("fasilitas %s sudah terdaftar", fac.Name)
	}
	return s.facilities.Update(ctx, fac)
}

func (s *FacilityService) DeleteFacility(ctx context.Context, id string) error {
	return s.facilities.Delete(ctx, id)
}

type SlotAvailability struct {
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
	Booked    int    `json:"booked"`
	Remaining int    `json:"remaining"`
}

func (s *FacilityService) GetAvailability(ctx context.Context, facilityID string, date domain.Date) ([]SlotAvailability, error) {
	fac, err := s.facilities.GetByID(ctx, facilityID)
	if err != nil {
		return nil, err
	}
	confirmed, err := s.bookings.ListConfirmedByDate(ctx, facilityID, date)
	if err != nil {
		return nil, err
	}

	step := fac.SlotDurationMinutes
	if step <= 0 {
		step = 60
	}
	openMin := fac.OpenTime.Minutes()
	closeMin := fac.CloseTime.Minutes()

	var slots []SlotAvailability
	for start := openMin; start+step <= closeMin; start += step {
		end := start + step
		booked := 0
		for _, b := range confirmed {
			bs := b.StartTime.Minutes()
			be := b.EndTime.Minutes()
			if bs < end && be > start {
				booked++
			}
		}
		rem := fac.MaxCapacity - booked
		if rem < 0 {
			rem = 0
		}
		slots = append(slots, SlotAvailability{
			StartTime: fmt.Sprintf("%02d:%02d:00", start/60, start%60),
			EndTime:   fmt.Sprintf("%02d:%02d:00", end/60, end%60),
			Booked:    booked,
			Remaining: rem,
		})
	}
	return slots, nil
}

func (s *FacilityService) ListBookings(ctx context.Context, p domain.Principal, f domain.BookingFilter, pr domain.PageRequest) (domain.Page[domain.FacilityBooking], error) {
	if p.Role == domain.RoleResident {
		f.UserID = &p.ProfileID
	}
	return s.bookings.List(ctx, f, pr)
}

type CreateBookingInput struct {
	FacilityID  string           `json:"facility_id"`
	BookingDate domain.Date      `json:"booking_date"`
	StartTime   domain.TimeOfDay `json:"start_time"`
	EndTime     domain.TimeOfDay `json:"end_time"`
}

func (s *FacilityService) CreateBooking(ctx context.Context, p domain.Principal, in CreateBookingInput) (domain.FacilityBooking, error) {
	if in.BookingDate.IsZero() {
		return domain.FacilityBooking{}, domain.Invalid("booking_date is required")
	}
	if in.EndTime.Minutes() <= in.StartTime.Minutes() {
		return domain.FacilityBooking{}, domain.Invalid("end_time must be after start_time")
	}
	var out domain.FacilityBooking
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		fac, err := s.facilities.GetByID(ctx, in.FacilityID)
		if err != nil {
			return err
		}
		if !fac.IsActive {
			return domain.Conflict("facility is currently inactive")
		}
		if in.StartTime.Minutes() < fac.OpenTime.Minutes() || in.EndTime.Minutes() > fac.CloseTime.Minutes() {
			return domain.Invalid("booking time must be within facility operating hours (%s - %s)", fac.OpenTime, fac.CloseTime)
		}
		alreadyBooked, err := s.bookings.ExistsUserOverlapping(ctx, fac.ID, p.ProfileID, in.BookingDate, in.StartTime, in.EndTime)
		if err != nil {
			return err
		}
		if alreadyBooked {
			return domain.Conflict("anda sudah memiliki booking aktif untuk fasilitas dan jam ini")
		}
		count, err := s.bookings.CountOverlapping(ctx, fac.ID, in.BookingDate, in.StartTime, in.EndTime)
		if err != nil {
			return err
		}
		if count >= fac.MaxCapacity {
			return domain.Conflict("facility slot is at maximum capacity")
		}
		id, err := s.bookings.NextID(ctx)
		if err != nil {
			return err
		}
		b, err := s.bookings.Create(ctx, domain.FacilityBooking{
			ID:          id,
			FacilityID:  fac.ID,
			UserID:      p.ProfileID,
			BookingDate: in.BookingDate,
			StartTime:   in.StartTime,
			EndTime:     in.EndTime,
			Status:      domain.BookingConfirmed,
			CreatedAt:   s.clock.Now(),
		})
		if err != nil {
			return err
		}
		out = b
		return nil
	})
	return out, err
}

func (s *FacilityService) CancelBooking(ctx context.Context, p domain.Principal, id string) (domain.FacilityBooking, error) {
	b, err := s.bookings.GetByID(ctx, id)
	if err != nil {
		return domain.FacilityBooking{}, err
	}
	if p.Role == domain.RoleResident && b.UserID != p.ProfileID {
		return domain.FacilityBooking{}, domain.NotFound("facility_booking")
	}
	if err := b.CanCancel(); err != nil {
		return domain.FacilityBooking{}, err
	}
	b.Status = domain.BookingCancelled
	return s.bookings.Update(ctx, b)
}

func (s *FacilityService) CompleteBooking(ctx context.Context, id string) (domain.FacilityBooking, error) {
	b, err := s.bookings.GetByID(ctx, id)
	if err != nil {
		return domain.FacilityBooking{}, err
	}
	if err := b.CanComplete(); err != nil {
		return domain.FacilityBooking{}, err
	}
	b.Status = domain.BookingCompleted
	return s.bookings.Update(ctx, b)
}
