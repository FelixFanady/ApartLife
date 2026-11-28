package usecase

import (
	"context"
	"strings"

	"residence-operations/api/internal/domain"
)

type CardService struct {
	tx       domain.Transactor
	clock    domain.Clock
	units    domain.UnitRepository
	cards    domain.AccessCardRepository
	requests domain.CardRequestRepository
	invoices domain.InvoiceRepository
}

func NewCardService(tx domain.Transactor, clock domain.Clock, units domain.UnitRepository, cards domain.AccessCardRepository,
	requests domain.CardRequestRepository, invoices domain.InvoiceRepository) *CardService {
	return &CardService{tx: tx, clock: clock, units: units, cards: cards, requests: requests, invoices: invoices}
}

func visibleCard(p domain.Principal, c domain.AccessCard) domain.AccessCard {
	if p.Role != domain.RoleAdmin {
		c.RFIDUID = domain.MaskRFID(c.RFIDUID)
	}
	return c
}

func normalizeRFID(v string) (string, error) {
	v = strings.ToUpper(strings.TrimSpace(v))
	if len(v) < 4 || len(v) > 64 {
		return "", domain.Invalid("rfid_uid must be between 4 and 64 characters")
	}
	for _, c := range v {
		if !(c >= '0' && c <= '9' || c >= 'A' && c <= 'Z' || c == ':' || c == '-') {
			return "", domain.Invalid("rfid_uid may only contain letters, digits, ':' and '-'")
		}
	}
	return v, nil
}

type CreateCardInput struct {
	UnitID            string `json:"unit_id"`
	RFIDUID           string `json:"rfid_uid"`
	CardLabel         string `json:"card_label"`
	HolderName        string `json:"holder_name"`
	AuthorizedFloor   *int   `json:"authorized_floor"`
	HasFacilityAccess *bool  `json:"has_facility_access"`
}

func (s *CardService) CreateCard(ctx context.Context, in CreateCardInput) (*domain.AccessCard, error) {
	unit, err := s.units.GetByID(ctx, in.UnitID)
	if err != nil {
		if domain.IsKind(err, domain.KindNotFound) {
			return nil, domain.Invalid("unit_id does not refer to an existing unit")
		}
		return nil, err
	}
	return s.issue(ctx, unit, in.RFIDUID, in.CardLabel, in.HolderName, in.AuthorizedFloor, in.HasFacilityAccess)
}

func (s *CardService) issue(ctx context.Context, unit *domain.Unit, rfid, label, holder string, floor *int, facility *bool) (*domain.AccessCard, error) {
	rfid, err := normalizeRFID(rfid)
	if err != nil {
		return nil, err
	}
	if label, err = requireText("card_label", label, 50); err != nil {
		return nil, err
	}
	if holder, err = requireText("holder_name", holder, 100); err != nil {
		return nil, err
	}
	c := &domain.AccessCard{
		UnitID: unit.ID, RFIDUID: rfid, CardLabel: label, HolderName: holder,
		AuthorizedFloor: unit.Floor, HasFacilityAccess: true, Status: domain.CardActive,
	}
	if floor != nil {
		c.AuthorizedFloor = *floor
	}
	if facility != nil {
		c.HasFacilityAccess = *facility
	}
	if err := s.cards.Create(ctx, c); err != nil {
		return nil, err
	}
	return c, nil
}

type UpdateCardInput struct {
	CardLabel         *string `json:"card_label"`
	HolderName        *string `json:"holder_name"`
	AuthorizedFloor   *int    `json:"authorized_floor"`
	HasFacilityAccess *bool   `json:"has_facility_access"`
}

func (s *CardService) UpdateCard(ctx context.Context, id string, in UpdateCardInput) (*domain.AccessCard, error) {
	c, err := s.cards.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if in.CardLabel != nil {
		if c.CardLabel, err = requireText("card_label", *in.CardLabel, 50); err != nil {
			return nil, err
		}
	}
	if in.HolderName != nil {
		if c.HolderName, err = requireText("holder_name", *in.HolderName, 100); err != nil {
			return nil, err
		}
	}
	if in.AuthorizedFloor != nil {
		c.AuthorizedFloor = *in.AuthorizedFloor
	}
	if in.HasFacilityAccess != nil {
		c.HasFacilityAccess = *in.HasFacilityAccess
	}
	if err := s.cards.Update(ctx, c); err != nil {
		return nil, err
	}
	return c, nil
}

type SetCardStatusInput struct {
	Status domain.CardStatus `json:"status"`
	Reason *string           `json:"reason"`
}

func cardCanMove(from, to domain.CardStatus) bool {
	switch from {
	case domain.CardActive:
		return to == domain.CardBlocked || to == domain.CardLost || to == domain.CardDeactivated
	case domain.CardBlocked:
		return to == domain.CardActive || to == domain.CardLost || to == domain.CardDeactivated
	case domain.CardLost:
		return to == domain.CardDeactivated
	}
	return false
}

func (s *CardService) SetStatus(ctx context.Context, id string, in SetCardStatusInput) (*domain.AccessCard, error) {
	if !in.Status.Valid() {
		return nil, domain.Invalid("status is not valid")
	}
	c, err := s.cards.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !cardCanMove(c.Status, in.Status) {
		return nil, domain.InvalidState("card cannot move from %s to %s", c.Status, in.Status)
	}
	reason, err := optionalText("reason", in.Reason, 500)
	if err != nil {
		return nil, err
	}
	if in.Status == domain.CardBlocked && reason == nil {
		return nil, domain.Invalid("reason is required when blocking a card")
	}
	c.Status = in.Status
	if in.Status == domain.CardActive {
		c.BlockedAt, c.BlockReason = nil, nil
	} else {
		now := s.clock.Now()
		c.BlockedAt, c.BlockReason = &now, reason
	}
	if err := s.cards.Update(ctx, c); err != nil {
		return nil, err
	}
	return c, nil
}

func (s *CardService) GetCard(ctx context.Context, p domain.Principal, id string) (*domain.AccessCard, error) {
	c, err := s.cards.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, c.UnitID); err != nil {
		return nil, domain.NotFound("access card")
	}
	v := visibleCard(p, *c)
	return &v, nil
}

func (s *CardService) ListCards(ctx context.Context, p domain.Principal, f domain.AccessCardFilter, pg domain.PageRequest) (domain.Page[domain.AccessCard], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.AccessCard]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.AccessCard]{}, domain.Invalid("status filter is not valid")
	}
	if p.Role != domain.RoleAdmin {
		f.Search = ""
	}
	page, err := s.cards.List(ctx, f, pg)
	if err != nil {
		return page, err
	}
	for i := range page.Items {
		page.Items[i] = visibleCard(p, page.Items[i])
	}
	return page, nil
}

type RequestCardInput struct {
	Type       domain.CardRequestType `json:"request_type"`
	LostCardID *string                `json:"lost_card_id"`
	HolderName string                 `json:"holder_name"`
	Reason     *string                `json:"reason"`
}

func (s *CardService) RequestCard(ctx context.Context, p domain.Principal, in RequestCardInput) (*domain.CardRequest, error) {
	unit, err := residentUnit(p)
	if err != nil {
		return nil, err
	}
	if !in.Type.Valid() {
		return nil, domain.Invalid("request_type must be new_additional, lost_replacement or damaged_replacement")
	}
	holder, err := requireText("holder_name", in.HolderName, 100)
	if err != nil {
		return nil, err
	}
	reason, err := optionalText("reason", in.Reason, 500)
	if err != nil {
		return nil, err
	}
	req := &domain.CardRequest{
		UnitID: unit, RequestedBy: p.UserID, Type: in.Type, HolderName: holder, Reason: reason, Status: domain.CardRequestPending,
	}
	switch in.Type {
	case domain.CardNewAdditional:
		req.FeeAmount = domain.DecimalFromUnits(cardFeeNew)
	case domain.CardLostReplacement:
		req.FeeAmount = domain.DecimalFromUnits(cardFeeLost)
	default:
		req.FeeAmount = domain.DecimalFromUnits(cardFeeDamaged)
	}

	err = s.tx.WithinTx(ctx, func(ctx context.Context) error {
		if in.Type.IsReplacement() {
			if in.LostCardID == nil || *in.LostCardID == "" {
				return domain.Invalid("lost_card_id is required for replacement requests")
			}
			card, err := s.cards.GetByID(ctx, *in.LostCardID)
			if err != nil || card.UnitID != unit {
				if err == nil || domain.IsKind(err, domain.KindNotFound) {
					return domain.Invalid("lost_card_id does not refer to a card of your unit")
				}
				return err
			}
			if card.Status == domain.CardDeactivated {
				return domain.InvalidState("this card is already deactivated")
			}
			open, err := s.requests.List(ctx, domain.CardRequestFilter{UnitID: unit, Status: domain.CardRequestPending}, domain.PageRequest{Limit: domain.MaxPageLimit})
			if err != nil {
				return err
			}
			for _, r := range open.Items {
				if r.LostCardID != nil && *r.LostCardID == card.ID {
					return domain.Conflict("a replacement request for this card is already pending")
				}
			}
			req.LostCardID = &card.ID
			if in.Type == domain.CardLostReplacement && card.Status == domain.CardActive {
				now := s.clock.Now()
				reasonText := "reported lost by resident"
				card.Status, card.BlockedAt, card.BlockReason = domain.CardLost, &now, &reasonText
				if err := s.cards.Update(ctx, card); err != nil {
					return err
				}
			}
		} else if in.LostCardID != nil && *in.LostCardID != "" {
			return domain.Invalid("lost_card_id is only allowed for replacement requests")
		}
		return s.requests.Create(ctx, req)
	})
	if err != nil {
		return nil, err
	}
	return req, nil
}

type ProcessCardRequestInput struct {
	Status  domain.CardRequestStatus `json:"status"`
	RFIDUID string                   `json:"rfid_uid"`
}

func (s *CardService) ProcessRequest(ctx context.Context, p domain.Principal, id string, in ProcessCardRequestInput) (*domain.CardRequest, error) {
	if !in.Status.Valid() {
		return nil, domain.Invalid("status is not valid")
	}
	var req *domain.CardRequest
	err := s.tx.WithinTx(ctx, func(ctx context.Context) error {
		var err error
		if req, err = s.requests.GetByID(ctx, id); err != nil {
			return err
		}
		if !req.Status.CanTransitionTo(in.Status) {
			return domain.InvalidState("request cannot move from %s to %s", req.Status, in.Status)
		}
		switch in.Status {
		case domain.CardRequestApproved:
			if req.FeeAmount > 0 {
				if _, err := issueInvoice(ctx, s.invoices, s.clock.Now(), req.UnitID, domain.InvoiceCardReplacement, req.FeeAmount, invoiceDueDays); err != nil {
					return err
				}
			}
		case domain.CardRequestCompleted:
			unit, err := s.units.GetByID(ctx, req.UnitID)
			if err != nil {
				return err
			}
			label := "Additional card"
			if req.Type.IsReplacement() {
				label = "Replacement card"
			}
			if _, err := s.issue(ctx, unit, in.RFIDUID, label, req.HolderName, nil, nil); err != nil {
				return err
			}
			if req.LostCardID != nil {
				old, err := s.cards.GetByID(ctx, *req.LostCardID)
				if err != nil {
					return err
				}
				if old.Status != domain.CardDeactivated {
					now := s.clock.Now()
					old.Status, old.BlockedAt = domain.CardDeactivated, &now
					if err := s.cards.Update(ctx, old); err != nil {
						return err
					}
				}
			}
		}
		req.Status = in.Status
		req.ProcessedBy = &p.UserID
		return s.requests.Update(ctx, req)
	})
	if err != nil {
		return nil, err
	}
	return req, nil
}

func (s *CardService) GetRequest(ctx context.Context, p domain.Principal, id string) (*domain.CardRequest, error) {
	r, err := s.requests.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if err := ensureUnitAccess(p, r.UnitID); err != nil {
		return nil, domain.NotFound("card request")
	}
	return r, nil
}

func (s *CardService) ListRequests(ctx context.Context, p domain.Principal, f domain.CardRequestFilter, pg domain.PageRequest) (domain.Page[domain.CardRequest], error) {
	unit, err := scopeUnit(p, f.UnitID)
	if err != nil {
		return domain.Page[domain.CardRequest]{}, err
	}
	f.UnitID = unit
	if f.Status != "" && !f.Status.Valid() {
		return domain.Page[domain.CardRequest]{}, domain.Invalid("status filter is not valid")
	}
	return s.requests.List(ctx, f, pg)
}
