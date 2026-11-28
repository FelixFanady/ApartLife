package usecase

import (
	"context"

	"residence-operations/api/internal/domain"
)

type PermitService struct {
	tx       domain.Transactor
	clock    domain.Clock
	permits  domain.PermitRepository
	invoices domain.InvoiceRepository
}

func NewPermitService(tx domain.Transactor, clock domain.Clock, permits domain.PermitRepository, invoices domain.InvoiceRepository) *PermitService {
	return &PermitService{tx: tx, clock: clock, permits: permits, invoices: invoices}
}

type SubmitPermitInput struct {
	Type           domain.PermitType `json:"permit_type"`
	StartDate      domain.Date       `json:"start_date"`
	EndDate        domain.Date       `json:"end_date"`
	ContractorName *string           `json:"contractor_name"`
	WorkerCount    int               `json:"worker_count"`
	Notes          *string           `json:"notes"`
}

func (s *PermitService) Submit(ctx context.Context, p domain.Principal, in SubmitPermitInput) (*domain.Permit, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	if !in.Type.Valid() {
		return nil, domain.Invalid("permit_type must be moving_in, moving_out or renovation")
	}
	if in.StartDate.IsZero() || in.EndDate.IsZero() {
		return nil, domain.Invalid("start_date and end_date are required")
	}
	if in.StartDate.Time().Before(today(s.clock).Time()) {
		return nil, domain.Invalid("start_date must not be in the past")
	}
	if in.EndDate.Time().Before(in.StartDate.Time()) {
		return nil, domain.Invalid("end_date must not be before start_date")
	}
	if in.WorkerCount < 0 {
		return nil, domain.Invalid("worker_count must not be negative")
	}
	contractor, err := optionalText("contractor_name", in.ContractorName, 100)
	if err != nil {
		return nil, err
	}
	notes, err := optionalText("notes", in.Notes, 2000)
	if err != nil {
		return nil, err
	}
	pm := &domain.Permit{
		UnitID: unit, Type: in.Type, StartDate: in.StartDate, EndDate: in.EndDate, ContractorName: contractor,
		WorkerCount: in.WorkerCount, Status: domain.PermitSubmitted, Notes: notes,
	}
	if err := s.permits.Create(ctx, pm); err != nil {
		return nil, err
	}
	return pm, nil
}

type DecidePermitInput struct {
	Status        domain.PermitStatus `json:"status"`
	DepositAmount *domain.Decimal     `json:"deposit_amount"`
	Notes         *string             `json:"notes"`
}

func (s *PermitService) Decide(ctx context.Context, id string, in DecidePermitInput) (*domain.Permit, error) {
	if !in.Status.Valid() {
		return nil, domain.Invalid("status is not valid")
	}
	notes, err := optionalText("notes", in.Notes, 2000)
	if err != nil {
		return nil, err
	}
	var out *domain.Permit
	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		pm, err := s.permits.GetByID(ctx, id)
		if err != nil {
			return err
		}
		if !pm.Status.CanTransitionTo(in.Status) {
			return domain.InvalidState("permit cannot move from %s to %s", pm.Status, in.Status)
		}
		if in.DepositAmount != nil && in.Status != domain.PermitApproved {
			return domain.Invalid("deposit_amount can only be set when approving a permit")
		}
		switch in.Status {
		case domain.PermitApproved:
			if in.DepositAmount != nil {
				if in.DepositAmount.IsNegative() {
					return domain.Invalid("deposit_amount must not be negative")
				}
				pm.DepositAmount = *in.DepositAmount
			}
			if pm.DepositAmount > 0 {
				inv, err := issueInvoice(ctx, s.invoices, s.clock.Now(), pm.UnitID, domain.InvoicePermitDeposit, pm.DepositAmount, invoiceDueDays)
				if err != nil {
					return err
				}
				pm.DepositInvoiceID = &inv.ID
			}
		case domain.PermitInProgress, domain.PermitDepositRefunded:
			if pm.DepositInvoiceID != nil {
				inv, err := s.invoices.GetByID(ctx, *pm.DepositInvoiceID)
				if err != nil {
					return err
				}
				if inv.PaymentStatus != domain.PaymentPaid {
					return domain.InvalidState("the deposit invoice %s has not been paid", inv.InvoiceNumber)
				}
			} else if in.Status == domain.PermitDepositRefunded {
				return domain.InvalidState("this permit has no deposit to refund")
			}
		}
		pm.Status = in.Status
		if in.Notes != nil {
			pm.Notes = notes
		}
		if err := s.permits.Update(ctx, pm); err != nil {
			return err
		}
		out = pm
		return nil
	})
	return out, err
}

func (s *PermitService) Get(ctx context.Context, p domain.Principal, id string) (*domain.Permit, error) {
	pm, err := s.permits.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, pm.UnitID); err != nil {
		return nil, domain.NotFound("permit")
	}
	return pm, nil
}

func (s *PermitService) List(ctx context.Context, p domain.Principal, f domain.PermitFilter, pg domain.PageRequest) (domain.Page[domain.Permit], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.Permit]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.Permit]{}, domain.Invalid("status filter is not valid")
	}
	return s.permits.List(ctx, f, pg)
}

type EmergencyService struct {
	clock  domain.Clock
	alerts domain.EmergencyAlertRepository
}

func NewEmergencyService(clock domain.Clock, alerts domain.EmergencyAlertRepository) *EmergencyService {
	return &EmergencyService{clock: clock, alerts: alerts}
}

func (s *EmergencyService) Trigger(ctx context.Context, p domain.Principal, t domain.AlertType) (*domain.EmergencyAlert, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	if !t.Valid() {
		return nil, domain.Invalid("alert_type must be medical, fire or security_threat")
	}
	active, err := s.alerts.List(ctx, domain.AlertFilter{UnitID: unit, ActiveOnly: true}, domain.PageRequest{Limit: domain.MaxPageLimit})
	if err != nil {
		return nil, err
	}
	for _, a := range active.Items {
		if a.AlertType == t {
			return nil, domain.Conflict("an active %s alert already exists for your unit", t)
		}
	}
	a := &domain.EmergencyAlert{UnitID: unit, TriggeredBy: p.UserID, AlertType: t, Status: domain.AlertTriggered}
	if err := s.alerts.Create(ctx, a); err != nil {
		return nil, err
	}
	return a, nil
}

func (s *EmergencyService) UpdateStatus(ctx context.Context, p domain.Principal, id string, status domain.AlertStatus) (*domain.EmergencyAlert, error) {
	a, err := s.alerts.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := a.Update(status, p.UserID, s.clock.Now()); err != nil {
		return nil, err
	}
	if err := s.alerts.Update(ctx, a); err != nil {
		return nil, err
	}
	return a, nil
}

func (s *EmergencyService) Get(ctx context.Context, p domain.Principal, id string) (*domain.EmergencyAlert, error) {
	a, err := s.alerts.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, a.UnitID); err != nil {
		return nil, domain.NotFound("emergency alert")
	}
	return a, nil
}

func (s *EmergencyService) List(ctx context.Context, p domain.Principal, f domain.AlertFilter, pg domain.PageRequest) (domain.Page[domain.EmergencyAlert], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.EmergencyAlert]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.EmergencyAlert]{}, domain.Invalid("status filter is not valid")
	}
	return s.alerts.List(ctx, f, pg)
}

type LostFoundService struct {
	clock domain.Clock
	items domain.LostFoundRepository
}

func NewLostFoundService(clock domain.Clock, items domain.LostFoundRepository) *LostFoundService {
	return &LostFoundService{clock: clock, items: items}
}

type ReportItemInput struct {
	Type          domain.LostFoundType `json:"type"`
	ItemName      string               `json:"item_name"`
	Category      domain.ItemCategory  `json:"category"`
	LocationFound string               `json:"location_found"`
	PhotoURL      *string              `json:"photo_url"`
}

func (s *LostFoundService) Report(ctx context.Context, p domain.Principal, in ReportItemInput) (*domain.LostFoundItem, error) {
	if in.Type != domain.ItemLost && in.Type != domain.ItemFound {
		return nil, domain.Invalid("type must be lost or found")
	}
	if !in.Category.Valid() {
		return nil, domain.Invalid("category must be electronics, wallet_card, keys, accessories or others")
	}
	name, err := requireText("item_name", in.ItemName, 150)
	if err != nil {
		return nil, err
	}
	loc, err := requireText("location_found", in.LocationFound, 150)
	if err != nil {
		return nil, err
	}
	photo, err := optionalURL("photo_url", in.PhotoURL)
	if err != nil {
		return nil, err
	}
	i := &domain.LostFoundItem{
		ReportedBy: p.UserID, Type: in.Type, ItemName: name, Category: in.Category, LocationFound: loc,
		PhotoURL: photo, Status: domain.LostFoundOpen,
	}
	if err := s.items.Create(ctx, i); err != nil {
		return nil, err
	}
	return i, nil
}

func (s *LostFoundService) Claim(ctx context.Context, p domain.Principal, id string) (*domain.LostFoundItem, error) {
	i, err := s.items.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := i.Claim(p.UserID, s.clock.Now()); err != nil {
		return nil, err
	}
	if err := s.items.Update(ctx, i); err != nil {
		return nil, err
	}
	return i, nil
}

func (s *LostFoundService) Close(ctx context.Context, id string) (*domain.LostFoundItem, error) {
	i, err := s.items.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if i.Status == domain.LostFoundClosed {
		return nil, domain.InvalidState("item is already closed")
	}
	i.Status = domain.LostFoundClosed
	if err := s.items.Update(ctx, i); err != nil {
		return nil, err
	}
	return i, nil
}

func (s *LostFoundService) Get(ctx context.Context, id string) (*domain.LostFoundItem, error) {
	return s.items.GetByID(ctx, id)
}

func (s *LostFoundService) List(ctx context.Context, f domain.LostFoundFilter, pg domain.PageRequest) (domain.Page[domain.LostFoundItem], error) {
	if f.Type != "" && f.Type != domain.ItemLost && f.Type != domain.ItemFound {
		return domain.Page[domain.LostFoundItem]{}, domain.Invalid("type filter is not valid")
	}
	if f.Category != "" && !f.Category.Valid() {
		return domain.Page[domain.LostFoundItem]{}, domain.Invalid("category filter is not valid")
	}
	return s.items.List(ctx, f, pg)
}

type AnnouncementService struct {
	items domain.AnnouncementRepository
}

func NewAnnouncementService(items domain.AnnouncementRepository) *AnnouncementService {
	return &AnnouncementService{items: items}
}

type AnnouncementInput struct {
	Title       string                      `json:"title"`
	Content     string                      `json:"content"`
	Category    domain.AnnouncementCategory `json:"category"`
	IsPublished *bool                       `json:"is_published"`
}

func (s *AnnouncementService) Create(ctx context.Context, p domain.Principal, in AnnouncementInput) (*domain.Announcement, error) {
	title, err := requireText("title", in.Title, 200)
	if err != nil {
		return nil, err
	}
	content, err := requireText("content", in.Content, 10000)
	if err != nil {
		return nil, err
	}
	if in.Category == "" {
		in.Category = domain.AnnouncementGeneral
	}
	if !in.Category.Valid() {
		return nil, domain.Invalid("category must be maintenance, event, emergency or general")
	}
	a := &domain.Announcement{AuthorID: p.UserID, Title: title, Content: content, Category: in.Category, IsPublished: true}
	if in.IsPublished != nil {
		a.IsPublished = *in.IsPublished
	}
	if err := s.items.Create(ctx, a); err != nil {
		return nil, err
	}
	return a, nil
}

type UpdateAnnouncementInput struct {
	Title       *string                      `json:"title"`
	Content     *string                      `json:"content"`
	Category    *domain.AnnouncementCategory `json:"category"`
	IsPublished *bool                        `json:"is_published"`
}

func (s *AnnouncementService) Update(ctx context.Context, id string, in UpdateAnnouncementInput) (*domain.Announcement, error) {
	a, err := s.items.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.Title != nil {
		if a.Title, err = requireText("title", *in.Title, 200); err != nil {
			return nil, err
		}
	}
	if in.Content != nil {
		if a.Content, err = requireText("content", *in.Content, 10000); err != nil {
			return nil, err
		}
	}
	if in.Category != nil {
		if !in.Category.Valid() {
			return nil, domain.Invalid("category must be maintenance, event, emergency or general")
		}
		a.Category = *in.Category
	}
	if in.IsPublished != nil {
		a.IsPublished = *in.IsPublished
	}
	if err := s.items.Update(ctx, a); err != nil {
		return nil, err
	}
	return a, nil
}

func (s *AnnouncementService) Get(ctx context.Context, p domain.Principal, id string) (*domain.Announcement, error) {
	a, err := s.items.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !a.IsPublished && p.Role != domain.RoleAdmin {
		return nil, domain.NotFound("announcement")
	}
	return a, nil
}

func (s *AnnouncementService) List(ctx context.Context, p domain.Principal, f domain.AnnouncementFilter, pg domain.PageRequest) (domain.Page[domain.Announcement], error) {
	if f.Category != "" && !f.Category.Valid() {
		return domain.Page[domain.Announcement]{}, domain.Invalid("category filter is not valid")
	}
	if p.Role != domain.RoleAdmin {
		f.PublishedOnly = true
	}
	return s.items.List(ctx, f, pg)
}
