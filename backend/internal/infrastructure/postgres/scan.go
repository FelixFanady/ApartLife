package postgres

import (
	"fmt"

	"residence-operations/api/internal/domain"
)

func textOf(src any) (string, error) {
	switch v := src.(type) {
	case string:
		return v, nil
	case []byte:
		return string(v), nil
	}
	return "", fmt.Errorf("unsupported source type %T", src)
}

type decimalScan struct{ dst *domain.Decimal }

func (s decimalScan) Scan(src any) error {
	t, err := textOf(src)
	if err != nil {
		return err
	}
	v, err := domain.ParseDecimal(t)
	if err != nil {
		return err
	}
	*s.dst = v
	return nil
}

type nullDecimalScan struct{ dst **domain.Decimal }

func (s nullDecimalScan) Scan(src any) error {
	if src == nil {
		*s.dst = nil
		return nil
	}
	var v domain.Decimal
	if err := (decimalScan{&v}).Scan(src); err != nil {
		return err
	}
	*s.dst = &v
	return nil
}

type dateScan struct{ dst *domain.Date }

func (s dateScan) Scan(src any) error {
	t, err := textOf(src)
	if err != nil {
		return err
	}
	v, err := domain.ParseDate(t)
	if err != nil {
		return err
	}
	*s.dst = v
	return nil
}

func decArg(p *domain.Decimal) any {
	if p == nil {
		return nil
	}
	return p.String()
}
