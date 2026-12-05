package postgres

import (
	"fmt"
	"time"

	"residence-operations/api/internal/domain"
)

func textOf(src any) (string, error) {
	switch v := src.(type) {
	case string:
		return v, nil
	case []byte:
		return string(v), nil
	case float64:
		return fmt.Sprintf("%.2f", v), nil
	case int64:
		return fmt.Sprintf("%d.00", v), nil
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

type dateScan struct{ dst *domain.Date }

func (s dateScan) Scan(src any) error {
	if tm, ok := src.(time.Time); ok {
		*s.dst = domain.DateOf(tm)
		return nil
	}
	t, err := textOf(src)
	if err != nil {
		return err
	}
	if len(t) > 10 {
		t = t[:10]
	}
	v, err := domain.ParseDate(t)
	if err != nil {
		return err
	}
	*s.dst = v
	return nil
}

type timeOfDayScan struct{ dst *domain.TimeOfDay }

func (s timeOfDayScan) Scan(src any) error {
	if tm, ok := src.(time.Time); ok {
		*s.dst = domain.TimeOfDay(tm.Format("15:04:05"))
		return nil
	}
	t, err := textOf(src)
	if err != nil {
		return err
	}
	v, err := domain.ParseTimeOfDay(t)
	if err != nil {
		return err
	}
	*s.dst = v
	return nil
}
