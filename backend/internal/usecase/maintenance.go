package usecase

import (
	"context"
	"strings"

	"residence-operations/api/internal/domain"
)

type MaintenanceService struct {
	tx       domain.Transactor
	clock    domain.Clock
	units    domain.UnitRepository
	profiles domain.ProfileRepository
	tickets  domain.TicketRepository
}

func NewMaintenanceService(
	tx domain.Transactor,
	clock domain.Clock,
	units domain.UnitRepository,
	profiles domain.ProfileRepository,
	tickets domain.TicketRepository,
) *MaintenanceService {
	return &MaintenanceService{tx: tx, clock: clock, units: units, profiles: profiles, tickets: tickets}
}

func (s *MaintenanceService) ListTickets(ctx context.Context, p domain.Principal, f domain.TicketFilter, pr domain.PageRequest) (domain.Page[domain.MaintenanceTicket], error) {
	switch p.Role {
	case domain.RoleResident:
		f.UnitID = nil
		f.ResidentProfileID = &p.ProfileID
		f.ResidentUnitID = p.UnitID
	case domain.RoleTechnician:
		f.AssignedTechnicianID = &p.ProfileID
	}
	return s.tickets.List(ctx, f, pr)
}

func (s *MaintenanceService) GetTicket(ctx context.Context, p domain.Principal, id string) (domain.MaintenanceTicket, error) {
	tk, err := s.tickets.GetByID(ctx, id)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	switch p.Role {
	case domain.RoleResident:
		if tk.ReportedBy != p.ProfileID && (p.UnitID == nil || tk.UnitID == nil || *tk.UnitID != *p.UnitID) {
			return domain.MaintenanceTicket{}, domain.NotFound("maintenance_ticket")
		}
	case domain.RoleTechnician:
		if tk.AssignedTechnicianID == nil || *tk.AssignedTechnicianID != p.ProfileID {
			return domain.MaintenanceTicket{}, domain.NotFound("maintenance_ticket")
		}
	}
	return tk, nil
}

type CreateTicketInput struct {
	UnitID      *int                  `json:"unit_id"`
	Location    *string               `json:"location"`
	Category    domain.TicketCategory `json:"category"`
	Title       string                `json:"title"`
	Description string                `json:"description"`
	PhotoURL    *string               `json:"photo_url"`
	Priority    domain.TicketPriority `json:"priority"`
}

func (s *MaintenanceService) CreateTicket(ctx context.Context, p domain.Principal, in CreateTicketInput) (domain.MaintenanceTicket, error) {
	if !in.Category.Valid() {
		return domain.MaintenanceTicket{}, domain.Invalid("invalid category")
	}
	if !in.Priority.Valid() {
		return domain.MaintenanceTicket{}, domain.Invalid("invalid priority")
	}
	title, err := requireText("title", in.Title, 150)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	desc, err := requireText("description", in.Description, 2000)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	photo, err := optionalFileOrURL("photo_url", in.PhotoURL)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}

	isPublic := in.Location != nil && strings.EqualFold(strings.TrimSpace(*in.Location), "Area publik")
	unitID := in.UnitID
	if isPublic {
		unitID = nil
	} else if p.Role == domain.RoleResident && unitID == nil {
		unitID = p.UnitID
	}
	if unitID != nil {
		if _, err := s.units.GetByID(ctx, *unitID); err != nil {
			return domain.MaintenanceTicket{}, err
		}
	}

	var out domain.MaintenanceTicket
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		id, err := s.tickets.NextID(ctx)
		if err != nil {
			return err
		}
		tk, err := s.tickets.Create(ctx, domain.MaintenanceTicket{
			ID:          id,
			UnitID:      unitID,
			ReportedBy:  p.ProfileID,
			Category:    in.Category,
			Title:       title,
			Description: desc,
			PhotoURL:    photo,
			Priority:    in.Priority,
			Status:      domain.TicketOpen,
			CreatedAt:   s.clock.Now(),
		})
		if err != nil {
			return err
		}
		out = tk
		return nil
	})
	return out, err
}

func (s *MaintenanceService) AssignTicket(ctx context.Context, ticketID, technicianID string) (domain.MaintenanceTicket, error) {
	tk, err := s.tickets.GetByID(ctx, ticketID)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	if err := tk.CanAssign(); err != nil {
		return domain.MaintenanceTicket{}, err
	}
	tech, err := s.profiles.GetByID(ctx, technicianID)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	if tech.Role != domain.RoleTechnician {
		return domain.MaintenanceTicket{}, domain.Invalid("assigned_technician_id must reference a technician profile")
	}
	tk.AssignedTechnicianID = &tech.ID
	tk.Status = domain.TicketAssigned
	return s.tickets.Update(ctx, tk)
}

func (s *MaintenanceService) UpdateTicketStatus(ctx context.Context, p domain.Principal, ticketID string, next domain.TicketStatus, notes *string) (domain.MaintenanceTicket, error) {
	tk, err := s.tickets.GetByID(ctx, ticketID)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	if p.Role == domain.RoleTechnician {
		if tk.AssignedTechnicianID == nil || *tk.AssignedTechnicianID != p.ProfileID {
			return domain.MaintenanceTicket{}, domain.Forbidden("ticket is not assigned to you")
		}
	}
	if err := tk.CanTransitionTo(next); err != nil {
		return domain.MaintenanceTicket{}, err
	}
	cleanNotes, err := optionalText("resolution_notes", notes, 2000)
	if err != nil {
		return domain.MaintenanceTicket{}, err
	}
	if cleanNotes != nil {
		tk.ResolutionNotes = cleanNotes
	}
	tk.Status = next
	if next == domain.TicketResolved {
		now := s.clock.Now()
		tk.ResolvedAt = &now
	}
	return s.tickets.Update(ctx, tk)
}
