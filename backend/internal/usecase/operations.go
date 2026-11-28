package usecase

import (
	"context"
	"strings"

	"residence-operations/api/internal/domain"
)

type MaintenanceService struct {
	clock   domain.Clock
	units   domain.UnitRepository
	users   domain.UserRepository
	tickets domain.MaintenanceTicketRepository
}

func NewMaintenanceService(clock domain.Clock, units domain.UnitRepository, users domain.UserRepository, tickets domain.MaintenanceTicketRepository) *MaintenanceService {
	return &MaintenanceService{clock: clock, units: units, users: users, tickets: tickets}
}

type CreateTicketInput struct {
	UnitID      *string                    `json:"unit_id"`
	Category    domain.MaintenanceCategory `json:"category"`
	Title       string                     `json:"title"`
	Description string                     `json:"description"`
	PhotoURL    *string                    `json:"photo_url"`
	Priority    domain.Priority            `json:"priority"`
}

func (s *MaintenanceService) Create(ctx context.Context, p domain.Principal, in CreateTicketInput) (*domain.MaintenanceTicket, error) {
	if !in.Category.Valid() {
		return nil, domain.Invalid("category must be plumbing, electrical, air_conditioner or civil_structure")
	}
	if in.Priority == "" {
		in.Priority = domain.PriorityMedium
	}
	if !in.Priority.Valid() {
		return nil, domain.Invalid("priority must be low, medium, high or urgent")
	}
	title, err := requireText("title", in.Title, 150)
	if err != nil {
		return nil, err
	}
	desc, err := requireText("description", in.Description, 4000)
	if err != nil {
		return nil, err
	}
	photo, err := optionalURL("photo_url", in.PhotoURL)
	if err != nil {
		return nil, err
	}
	var unit *string
	if p.Role == domain.RoleResident {
		u, err := residentUnit(p)
		if err != nil {
			return nil, err
		}
		unit = &u
	} else if in.UnitID = cleanPtr(in.UnitID); in.UnitID != nil {
		if _, err := s.units.GetByID(ctx, *in.UnitID); err != nil {
			if domain.IsKind(err, domain.KindNotFound) {
				return nil, domain.Invalid("unit_id does not refer to an existing unit")
			}
			return nil, err
		}
		unit = in.UnitID
	}
	t := &domain.MaintenanceTicket{
		UnitID: unit, ReportedBy: p.UserID, Category: in.Category, Title: title, Description: desc,
		PhotoURL: photo, Priority: in.Priority, Status: domain.TicketOpen,
	}
	if err := s.tickets.Create(ctx, t); err != nil {
		return nil, err
	}
	return t, nil
}

func (s *MaintenanceService) canView(p domain.Principal, t *domain.MaintenanceTicket) bool {
	switch p.Role {
	case domain.RoleAdmin:
		return true
	case domain.RoleResident:
		return t.ReportedBy == p.UserID || (t.UnitID != nil && *t.UnitID == p.UnitID)
	case domain.RoleTechnician:
		return t.AssignedTechnicianID != nil && *t.AssignedTechnicianID == p.UserID
	}
	return false
}

func (s *MaintenanceService) Get(ctx context.Context, p domain.Principal, id string) (*domain.MaintenanceTicket, error) {
	t, err := s.tickets.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !s.canView(p, t) {
		return nil, domain.NotFound("maintenance ticket")
	}
	return t, nil
}

func (s *MaintenanceService) List(ctx context.Context, p domain.Principal, f domain.TicketFilter, pg domain.PageRequest) (domain.Page[domain.MaintenanceTicket], error) {
	switch p.Role {
	case domain.RoleResident:
		unit, err := residentUnit(p)
		if err != nil {
			return domain.Page[domain.MaintenanceTicket]{}, err
		}
		f.UnitID = unit
	case domain.RoleTechnician:
		f.TechnicianID = p.UserID
	}
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.MaintenanceTicket]{}, domain.Invalid("status filter is not valid")
	}
	if f.Priority != "" && !f.Priority.Valid() {
		return domain.Page[domain.MaintenanceTicket]{}, domain.Invalid("priority filter is not valid")
	}
	if f.Category != "" && !f.Category.Valid() {
		return domain.Page[domain.MaintenanceTicket]{}, domain.Invalid("category filter is not valid")
	}
	return s.tickets.List(ctx, f, pg)
}

func (s *MaintenanceService) Assign(ctx context.Context, id, technicianID string) (*domain.MaintenanceTicket, error) {
	t, err := s.tickets.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	tech, err := s.users.GetUser(ctx, technicianID)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("technician_id does not refer to an existing user")
		}
		return nil, err
	}
	if tech.Role != domain.RoleTechnician || !tech.IsActive {
		return nil, domain.Invalid("technician_id must refer to an active technician")
	}
	if err := t.Assign(technicianID); err != nil {
		return nil, err
	}
	if err := s.tickets.Update(ctx, t); err != nil {
		return nil, err
	}
	return t, nil
}

type UpdateTicketInput struct {
	Status          *domain.TicketStatus `json:"status"`
	Priority        *domain.Priority     `json:"priority"`
	ResolutionNotes *string              `json:"resolution_notes"`
}

func (s *MaintenanceService) Update(ctx context.Context, p domain.Principal, id string, in UpdateTicketInput) (*domain.MaintenanceTicket, error) {
	t, err := s.Get(ctx, p, id)
	if err != nil {
		return nil, err
	}
	if p.Role == domain.RoleTechnician {
		if in.Priority != nil {
			return nil, domain.Forbidden("technicians cannot change ticket priority")
		}
		if in.Status != nil && *in.Status != domain.TicketInProgress && *in.Status != domain.TicketResolved {
			return nil, domain.Forbidden("technicians can only set in_progress or resolved")
		}
	}
	if in.Priority != nil {
		if !in.Priority.Valid() {
			return nil, domain.Invalid("priority must be low, medium, high or urgent")
		}
		t.Priority = *in.Priority
	}
	notes, err := optionalText("resolution_notes", in.ResolutionNotes, 4000)
	if err != nil {
		return nil, err
	}
	if in.ResolutionNotes != nil {
		t.ResolutionNotes = notes
	}
	if in.Status != nil {
		if err := t.MoveTo(*in.Status, s.clock.Now()); err != nil {
			return nil, err
		}
		if *in.Status == domain.TicketResolved && t.ResolutionNotes == nil {
			return nil, domain.Invalid("resolution_notes is required when resolving a ticket")
		}
	}
	if err := s.tickets.Update(ctx, t); err != nil {
		return nil, err
	}
	return t, nil
}

func (s *MaintenanceService) Stats(ctx context.Context, p domain.Principal) (domain.TicketStats, error) {
	if p.Role == domain.RoleTechnician {
		return s.tickets.Stats(ctx, p.UserID)
	}
	return s.tickets.Stats(ctx, "")
}

type VisitorService struct {
	clock  domain.Clock
	passes domain.VisitorPassRepository
}

func NewVisitorService(clock domain.Clock, passes domain.VisitorPassRepository) *VisitorService {
	return &VisitorService{clock: clock, passes: passes}
}

type CreateVisitorInput struct {
	VisitorName   string      `json:"visitor_name"`
	VisitorPhone  *string     `json:"visitor_phone"`
	VehicleNumber *string     `json:"vehicle_number"`
	ValidDate     domain.Date `json:"valid_date"`
}

func (s *VisitorService) Create(ctx context.Context, p domain.Principal, in CreateVisitorInput) (*domain.VisitorPass, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	name, err := requireText("visitor_name", in.VisitorName, 100)
	if err != nil {
		return nil, err
	}
	phone, err := optionalText("visitor_phone", in.VisitorPhone, 20)
	if err != nil {
		return nil, err
	}
	vehicle, err := optionalText("vehicle_number", in.VehicleNumber, 20)
	if err != nil {
		return nil, err
	}
	if vehicle != nil {
		v := normalizePlate(*vehicle)
		vehicle = &v
	}
	if in.ValidDate.IsZero() {
		return nil, domain.Invalid("valid_date is required")
	}
	if in.ValidDate.Time().Before(today(s.clock).Time()) {
		return nil, domain.Invalid("valid_date must not be in the past")
	}
	for attempt := 0; attempt < 5; attempt++ {
		code, err := randomCode(8)
		if err != nil {
			return nil, err
		}
		v := &domain.VisitorPass{
			UnitID: unit, VisitorName: name, VisitorPhone: phone, VehicleNumber: vehicle,
			PassCode: code, ValidDate: in.ValidDate, Status: domain.VisitorActive,
		}
		err = s.passes.Create(ctx, v)
		if err == nil {
			return v, nil
		}
		if !domain.IsKind(err, domain.KindConflict) {
			return nil, err
		}
	}
	return nil, domain.Conflict("could not generate a unique pass code, please retry")
}

func (s *VisitorService) expire(ctx context.Context) error {
	_, err := s.passes.ExpireBefore(ctx, today(s.clock))
	return err
}

func (s *VisitorService) Get(ctx context.Context, p domain.Principal, id string) (*domain.VisitorPass, error) {
	v, err := s.passes.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, v.UnitID); err != nil {
		return nil, domain.NotFound("visitor pass")
	}
	return v, nil
}

func (s *VisitorService) Cancel(ctx context.Context, p domain.Principal, id string) (*domain.VisitorPass, error) {
	v, err := s.Get(ctx, p, id)
	if err != nil {
		return nil, err
	}
	if err := v.Cancel(); err != nil {
		return nil, err
	}
	if err := s.passes.Update(ctx, v); err != nil {
		return nil, err
	}
	return v, nil
}

func (s *VisitorService) Lookup(ctx context.Context, code string) (*domain.VisitorPass, error) {
	if err := s.expire(ctx); err != nil {
		return nil, err
	}
	return s.passes.GetByCode(ctx, strings.ToUpper(strings.TrimSpace(code)))
}

func (s *VisitorService) transition(ctx context.Context, id string, fn func(*domain.VisitorPass) error) (*domain.VisitorPass, error) {
	if err := s.expire(ctx); err != nil {
		return nil, err
	}
	v, err := s.passes.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := fn(v); err != nil {
		return nil, err
	}
	if err := s.passes.Update(ctx, v); err != nil {
		return nil, err
	}
	return v, nil
}

func (s *VisitorService) CheckIn(ctx context.Context, id string) (*domain.VisitorPass, error) {
	return s.transition(ctx, id, func(v *domain.VisitorPass) error { return v.CheckIn(s.clock.Now()) })
}

func (s *VisitorService) CheckOut(ctx context.Context, id string) (*domain.VisitorPass, error) {
	return s.transition(ctx, id, func(v *domain.VisitorPass) error { return v.CheckOut(s.clock.Now()) })
}

func (s *VisitorService) List(ctx context.Context, p domain.Principal, f domain.VisitorFilter, pg domain.PageRequest) (domain.Page[domain.VisitorPass], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.VisitorPass]{}, err
	}
	f.UnitID = unit
	if f.Status != "" {
		switch f.Status {
		case domain.VisitorActive, domain.VisitorCheckedIn, domain.VisitorCompleted, domain.VisitorExpired:
		default:
			return domain.Page[domain.VisitorPass]{}, domain.Invalid("status filter is not valid")
		}
	}
	if err := s.expire(ctx); err != nil {
		return domain.Page[domain.VisitorPass]{}, err
	}
	return s.passes.List(ctx, f, pg)
}

func normalizePlate(v string) string {
	return strings.ToUpper(strings.Join(strings.Fields(v), " "))
}

type ParkingService struct {
	tx       domain.Transactor
	units    domain.UnitRepository
	slots    domain.ParkingSlotRepository
	vehicles domain.VehicleRepository
}

func NewParkingService(tx domain.Transactor, units domain.UnitRepository, slots domain.ParkingSlotRepository, vehicles domain.VehicleRepository) *ParkingService {
	return &ParkingService{tx: tx, units: units, slots: slots, vehicles: vehicles}
}

type ParkingSlotInput struct {
	SlotCode    string             `json:"slot_code"`
	Zone        string             `json:"zone"`
	VehicleType domain.VehicleType `json:"vehicle_type"`
}

func (s *ParkingService) CreateSlot(ctx context.Context, in ParkingSlotInput) (*domain.ParkingSlot, error) {
	code, err := requireText("slot_code", in.SlotCode, 20)
	if err != nil {
		return nil, err
	}
	zone, err := requireText("zone", in.Zone, 30)
	if err != nil {
		return nil, err
	}
	if !in.VehicleType.Valid() {
		return nil, domain.Invalid("vehicle_type must be car or motorcycle")
	}
	slot := &domain.ParkingSlot{SlotCode: strings.ToUpper(code), Zone: zone, VehicleType: in.VehicleType}
	if err := s.slots.Create(ctx, slot); err != nil {
		return nil, err
	}
	return slot, nil
}

type UpdateSlotInput struct {
	SlotCode    *string             `json:"slot_code"`
	Zone        *string             `json:"zone"`
	VehicleType *domain.VehicleType `json:"vehicle_type"`
}

func (s *ParkingService) UpdateSlot(ctx context.Context, id string, in UpdateSlotInput) (*domain.ParkingSlot, error) {
	slot, err := s.slots.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.SlotCode != nil {
		code, err := requireText("slot_code", *in.SlotCode, 20)
		if err != nil {
			return nil, err
		}
		slot.SlotCode = strings.ToUpper(code)
	}
	if in.Zone != nil {
		if slot.Zone, err = requireText("zone", *in.Zone, 30); err != nil {
			return nil, err
		}
	}
	if in.VehicleType != nil {
		if !in.VehicleType.Valid() {
			return nil, domain.Invalid("vehicle_type must be car or motorcycle")
		}
		if slot.IsOccupied && *in.VehicleType != slot.VehicleType {
			return nil, domain.InvalidState("the vehicle type of an occupied slot cannot be changed")
		}
		slot.VehicleType = *in.VehicleType
	}
	if err := s.slots.Update(ctx, slot); err != nil {
		return nil, err
	}
	return slot, nil
}

func (s *ParkingService) ListSlots(ctx context.Context, f domain.ParkingSlotFilter, pg domain.PageRequest) (domain.Page[domain.ParkingSlot], error) {
	if f.VehicleType != "" && !f.VehicleType.Valid() {
		return domain.Page[domain.ParkingSlot]{}, domain.Invalid("vehicle_type filter is not valid")
	}
	return s.slots.List(ctx, f, pg)
}

type RegisterVehicleInput struct {
	UnitID      string             `json:"unit_id"`
	PlateNumber string             `json:"plate_number"`
	VehicleType domain.VehicleType `json:"vehicle_type"`
	BrandModel  *string            `json:"brand_model"`
}

func (s *ParkingService) Register(ctx context.Context, p domain.Principal, in RegisterVehicleInput) (*domain.Vehicle, error) {
	unit := in.UnitID
	if p.Role == domain.RoleResident {
		u, err := residentUnit(p)
		if err != nil {
			return nil, err
		}
		unit = u
	} else if _, err := s.units.GetByID(ctx, unit); err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("unit_id does not refer to an existing unit")
		}
		return nil, err
	}
	plate, err := requireText("plate_number", in.PlateNumber, 20)
	if err != nil {
		return nil, err
	}
	if !in.VehicleType.Valid() {
		return nil, domain.Invalid("vehicle_type must be car or motorcycle")
	}
	brand, err := optionalText("brand_model", in.BrandModel, 100)
	if err != nil {
		return nil, err
	}
	v := &domain.Vehicle{
		UnitID: unit, PlateNumber: normalizePlate(plate), VehicleType: in.VehicleType, BrandModel: brand, Status: domain.VehicleActive,
	}
	if err := s.vehicles.Create(ctx, v); err != nil {
		return nil, err
	}
	return v, nil
}

type UpdateVehicleInput struct {
	BrandModel *string               `json:"brand_model"`
	Status     *domain.VehicleStatus `json:"status"`
}

func (s *ParkingService) UpdateVehicle(ctx context.Context, p domain.Principal, id string, in UpdateVehicleInput) (*domain.Vehicle, error) {
	var out *domain.Vehicle
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		v, err := s.GetVehicle(ctx, p, id)
		if err != nil {
			return err
		}
		if in.BrandModel != nil {
			if v.BrandModel, err = optionalText("brand_model", in.BrandModel, 100); err != nil {
				return err
			}
		}
		if in.Status != nil {
			if *in.Status != domain.VehicleActive && *in.Status != domain.VehicleInactive {
				return domain.Invalid("status must be active or inactive")
			}
			v.Status = *in.Status
			if v.Status == domain.VehicleInactive && v.ParkingSlotID != nil {
				if err := s.release(ctx, v); err != nil {
					return err
				}
			}
		}
		if err := s.vehicles.Update(ctx, v); err != nil {
			return err
		}
		out = v
		return nil
	})
	return out, err
}

func (s *ParkingService) release(ctx context.Context, v *domain.Vehicle) error {
	if v.ParkingSlotID == nil {
		return nil
	}
	old, err := s.slots.GetByID(ctx, *v.ParkingSlotID)
	if err != nil {
		return err
	}
	old.IsOccupied = false
	if err := s.slots.Update(ctx, old); err != nil {
		return err
	}
	v.ParkingSlotID = nil
	return nil
}

func (s *ParkingService) AssignSlot(ctx context.Context, id string, slotID *string) (*domain.Vehicle, error) {
	var out *domain.Vehicle
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		v, err := s.vehicles.GetByID(ctx, id)
		if err != nil {
			return err
		}
		if slotID != nil && *slotID == "" {
			slotID = nil
		}
		if slotID != nil && v.ParkingSlotID != nil && *v.ParkingSlotID == *slotID {
			out = v
			return nil
		}
		if slotID != nil {
			if v.Status != domain.VehicleActive {
				return domain.InvalidState("only active vehicles can be assigned a parking slot")
			}
			slot, err := s.slots.GetByID(ctx, *slotID)
			if err != nil {
				if domain.IsKind(err, domain.KindNotFound) {
					return domain.Invalid("parking_slot_id does not refer to an existing slot")
				}
				return err
			}
			if slot.IsOccupied {
				return domain.Conflict("parking slot %s is already occupied", slot.SlotCode)
			}
			if slot.VehicleType != v.VehicleType {
				return domain.InvalidState("parking slot %s is for %s vehicles", slot.SlotCode, slot.VehicleType)
			}
			if err := s.release(ctx, v); err != nil {
				return err
			}
			slot.IsOccupied = true
			if err := s.slots.Update(ctx, slot); err != nil {
				return err
			}
			v.ParkingSlotID = &slot.ID
		} else if err := s.release(ctx, v); err != nil {
			return err
		}
		if err := s.vehicles.Update(ctx, v); err != nil {
			return err
		}
		out = v
		return nil
	})
	return out, err
}

func (s *ParkingService) GetVehicle(ctx context.Context, p domain.Principal, id string) (*domain.Vehicle, error) {
	v, err := s.vehicles.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, v.UnitID); err != nil {
		return nil, domain.NotFound("vehicle")
	}
	return v, nil
}

func (s *ParkingService) ListVehicles(ctx context.Context, p domain.Principal, f domain.VehicleFilter, pg domain.PageRequest) (domain.Page[domain.Vehicle], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.Vehicle]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && f.Status != domain.VehicleActive && f.Status != domain.VehicleInactive {
		return domain.Page[domain.Vehicle]{}, domain.Invalid("status filter is not valid")
	}
	return s.vehicles.List(ctx, f, pg)
}
