package usecase

import (
	"context"
	"testing"
	"time"

	"residence-operations/api/internal/domain"
)

type stubUnitRepo struct {
	unit    domain.Unit
	deleted bool
}

func (s *stubUnitRepo) List(context.Context, domain.UnitFilter, domain.PageRequest) (domain.Page[domain.Unit], error) {
	return domain.Page[domain.Unit]{}, nil
}
func (s *stubUnitRepo) GetByID(context.Context, int) (domain.Unit, error) {
	if s.unit.ID == 0 {
		return domain.Unit{}, domain.NotFound("unit")
	}
	return s.unit, nil
}
func (s *stubUnitRepo) ExistsByNumberAndTower(context.Context, string, domain.TowerBlock, int) (bool, error) {
	return false, nil
}
func (s *stubUnitRepo) Create(context.Context, domain.Unit) (domain.Unit, error) {
	return domain.Unit{}, nil
}
func (s *stubUnitRepo) Update(context.Context, domain.Unit) (domain.Unit, error) {
	return domain.Unit{}, nil
}
func (s *stubUnitRepo) Delete(context.Context, int) error {
	s.deleted = true
	return nil
}

type stubProfileRepo struct {
	total int
}

func (s *stubProfileRepo) List(context.Context, domain.ProfileFilter, domain.PageRequest) (domain.Page[domain.Profile], error) {
	return domain.Page[domain.Profile]{Total: s.total}, nil
}
func (s *stubProfileRepo) GetByID(context.Context, string) (domain.Profile, error) {
	return domain.Profile{}, nil
}
func (s *stubProfileRepo) Create(context.Context, domain.Profile) (domain.Profile, error) {
	return domain.Profile{}, nil
}
func (s *stubProfileRepo) Update(context.Context, domain.Profile) (domain.Profile, error) {
	return domain.Profile{}, nil
}
func (s *stubProfileRepo) Delete(context.Context, string) error { return nil }
func (s *stubProfileRepo) NextID(context.Context, string) (string, error) {
	return "", nil
}

type stubInvoiceRepo struct {
	hasActive bool
}

func (s *stubInvoiceRepo) List(context.Context, domain.InvoiceFilter, domain.PageRequest) (domain.Page[domain.Invoice], error) {
	return domain.Page[domain.Invoice]{}, nil
}
func (s *stubInvoiceRepo) GetByID(context.Context, string) (domain.Invoice, error) {
	return domain.Invoice{}, nil
}
func (s *stubInvoiceRepo) HasActiveByUnit(context.Context, int) (bool, error) {
	return s.hasActive, nil
}
func (s *stubInvoiceRepo) Create(context.Context, domain.Invoice) (domain.Invoice, error) {
	return domain.Invoice{}, nil
}
func (s *stubInvoiceRepo) Update(context.Context, domain.Invoice) (domain.Invoice, error) {
	return domain.Invoice{}, nil
}
func (s *stubInvoiceRepo) NextIDAndNumber(context.Context, time.Time) (string, string, error) {
	return "", "", nil
}

func TestDeleteUnitGuards(t *testing.T) {
	tests := []struct {
		name        string
		unit        domain.Unit
		residents   int
		hasActive   bool
		wantErrKind domain.Kind
		wantErrMsg  string
		wantDeleted bool
	}{
		{
			name:        "vacant without residents or active bills succeeds",
			unit:        domain.Unit{ID: 1, UnitNumber: "417", TowerBlock: domain.TowerB3, Floor: 5, Status: domain.UnitVacant},
			wantDeleted: true,
		},
		{
			name:        "occupied status blocked",
			unit:        domain.Unit{ID: 2, UnitNumber: "417", TowerBlock: domain.TowerB3, Floor: 5, Status: domain.UnitOccupied},
			wantErrKind: domain.KindConflict,
			wantErrMsg:  "unit 417 tidak dapat dihapus karena masih dihuni",
		},
		{
			name:        "registered resident blocked",
			unit:        domain.Unit{ID: 3, UnitNumber: "418", TowerBlock: domain.TowerB3, Floor: 5, Status: domain.UnitVacant},
			residents:   1,
			wantErrKind: domain.KindConflict,
			wantErrMsg:  "unit 418 tidak dapat dihapus karena masih dihuni",
		},
		{
			name:        "active invoice blocked",
			unit:        domain.Unit{ID: 4, UnitNumber: "419", TowerBlock: domain.TowerB3, Floor: 5, Status: domain.UnitVacant},
			hasActive:   true,
			wantErrKind: domain.KindConflict,
			wantErrMsg:  "unit 419 tidak dapat dihapus karena masih memiliki tagihan aktif",
		},
		{
			name:        "occupied and active invoice blocked",
			unit:        domain.Unit{ID: 5, UnitNumber: "420", TowerBlock: domain.TowerB3, Floor: 5, Status: domain.UnitOccupied},
			hasActive:   true,
			wantErrKind: domain.KindConflict,
			wantErrMsg:  "unit 420 tidak dapat dihapus karena masih dihuni dan masih memiliki tagihan aktif",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			units := &stubUnitRepo{unit: tc.unit}
			profiles := &stubProfileRepo{total: tc.residents}
			invoices := &stubInvoiceRepo{hasActive: tc.hasActive}
			svc := NewProfileService(nil, domain.SystemClock{}, units, profiles, nil, nil, invoices, nil)

			err := svc.DeleteUnit(context.Background(), tc.unit.ID)
			if tc.wantErrKind != 0 {
				if !domain.IsKind(err, tc.wantErrKind) {
					t.Fatalf("DeleteUnit() err = %v, want kind %v", err, tc.wantErrKind)
				}
				if err.Error() != tc.wantErrMsg {
					t.Fatalf("DeleteUnit() err = %q, want %q", err.Error(), tc.wantErrMsg)
				}
			} else if err != nil {
				t.Fatalf("DeleteUnit() unexpected err = %v", err)
			}
			if units.deleted != tc.wantDeleted {
				t.Fatalf("units.deleted = %v, want %v", units.deleted, tc.wantDeleted)
			}
		})
	}
}
