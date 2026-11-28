package httpapi

import (
	"context"
	"net/http"

	"residence-operations/api/internal/domain"
)

type rc struct {
	Ctx context.Context
	P   domain.Principal
	R   *http.Request
}

func (c *rc) ID() string { return c.R.PathValue("id") }

func (c *rc) Q(key string) string { return c.R.URL.Query().Get(key) }

func (c *rc) Page() domain.PageRequest { return pageOf(c.R) }

func (c *rc) Date(key string) (*domain.Date, error) {
	raw := c.Q(key)
	if raw == "" {
		return nil, nil
	}
	d, err := domain.ParseDate(raw)
	if err != nil {
		return nil, domain.Invalid("%s: %v", key, err)
	}
	return &d, nil
}

func (c *rc) Bool(key string) (*bool, error) {
	switch c.Q(key) {
	case "":
		return nil, nil
	case "true":
		v := true
		return &v, nil
	case "false":
		v := false
		return &v, nil
	}
	return nil, domain.Invalid("%s must be true or false", key)
}

func get(status int, fn func(c *rc) (any, error)) handlerFunc {
	return func(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
		v, err := fn(&rc{Ctx: r.Context(), P: p, R: r})
		if err != nil {
			return err
		}
		writeJSON(w, status, v)
		return nil
	}
}

func send[In any](status int, fn func(c *rc, in In) (any, error)) handlerFunc {
	return func(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
		var in In
		if err := decode(r, &in); err != nil {
			return err
		}
		v, err := fn(&rc{Ctx: r.Context(), P: p, R: r}, in)
		if err != nil {
			return err
		}
		writeJSON(w, status, v)
		return nil
	}
}

var prefixRoles = map[string]domain.Role{
	"admin":      domain.RoleAdmin,
	"resident":   domain.RoleResident,
	"security":   domain.RoleSecurity,
	"laundry":    domain.RoleLaundryStaff,
	"technician": domain.RoleTechnician,
}

func (s *Server) on(method, suffix string, h handlerFunc, prefixes ...string) {
	for _, prefix := range prefixes {
		s.route(method+" /api/v1/"+prefix+suffix, h, prefixRoles[prefix])
	}
}

func (s *Server) anyRole(method, path string, h handlerFunc) {
	s.route(method+" /api/v1"+path, h)
}
