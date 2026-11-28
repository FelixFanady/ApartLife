package httpapi

import (
	"net/http"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) login(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := decode(r, &in); err != nil {
		return err
	}
	res, err := s.auth.Login(r.Context(), in.Email, in.Password)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, res)
	return nil
}

func (s *Server) me(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
	u, err := s.auth.Me(r.Context(), p.UserID)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) updateMe(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
	var in usecase.UpdateMeInput
	if err := decode(r, &in); err != nil {
		return err
	}
	u, err := s.auth.UpdateMe(r.Context(), p.UserID, in)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) changePassword(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
	var in struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := decode(r, &in); err != nil {
		return err
	}
	if err := s.auth.ChangePassword(r.Context(), p.UserID, in.CurrentPassword, in.NewPassword); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) listUnits(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	q := r.URL.Query()
	page, err := s.admin.ListUnits(r.Context(), domain.UnitFilter{
		Search: q.Get("search"), TowerBlock: q.Get("tower_block"), Status: domain.UnitStatus(q.Get("status")),
	}, pageOf(r))
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, page)
	return nil
}

func (s *Server) createUnit(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	var in usecase.CreateUnitInput
	if err := decode(r, &in); err != nil {
		return err
	}
	u, err := s.admin.CreateUnit(r.Context(), in)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusCreated, u)
	return nil
}

func (s *Server) getUnit(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	u, err := s.admin.GetUnit(r.Context(), r.PathValue("id"))
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) updateUnit(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	var in usecase.UpdateUnitInput
	if err := decode(r, &in); err != nil {
		return err
	}
	u, err := s.admin.UpdateUnit(r.Context(), r.PathValue("id"), in)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) residentUnit(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
	if p.UnitID == "" {
		return domain.NotFound("unit")
	}
	u, err := s.admin.GetUnit(r.Context(), p.UnitID)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) listUsers(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	q := r.URL.Query()
	page, err := s.admin.ListUsers(r.Context(), domain.UserFilter{
		Search: q.Get("search"), Role: domain.Role(q.Get("role")), UnitID: q.Get("unit_id"),
	}, pageOf(r))
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, page)
	return nil
}

func (s *Server) createUser(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	var in usecase.CreateUserInput
	if err := decode(r, &in); err != nil {
		return err
	}
	res, err := s.admin.CreateUser(r.Context(), in)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusCreated, res)
	return nil
}

func (s *Server) getUser(w http.ResponseWriter, r *http.Request, _ domain.Principal) error {
	u, err := s.admin.GetUser(r.Context(), r.PathValue("id"))
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}

func (s *Server) updateUser(w http.ResponseWriter, r *http.Request, p domain.Principal) error {
	var in usecase.UpdateUserInput
	if err := decode(r, &in); err != nil {
		return err
	}
	u, err := s.admin.UpdateUser(r.Context(), p.UserID, r.PathValue("id"), in)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, u)
	return nil
}
