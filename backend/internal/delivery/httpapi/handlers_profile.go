package httpapi

import (
	"net/http"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Identifier string `json:"identifier"`
		Password   string `json:"password"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	res, err := s.auth.Login(r.Context(), body.Identifier, body.Password)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleLogout(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"logged_out": true})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	res, err := s.auth.Me(r.Context(), principalFrom(r.Context()))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleUpdateMe(w http.ResponseWriter, r *http.Request) {
	var body struct {
		FullName    *string `json:"full_name"`
		PhoneNumber *string `json:"phone_number"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	pr, err := s.auth.UpdateMe(r.Context(), principalFrom(r.Context()), body.FullName, body.PhoneNumber)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, pr)
}

func (s *Server) handleChangePassword(w http.ResponseWriter, r *http.Request) {
	var body struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	if err := s.auth.ChangePassword(r.Context(), principalFrom(r.Context()), body.CurrentPassword, body.NewPassword); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"updated": true})
}

func (s *Server) handleListUnits(w http.ResponseWriter, r *http.Request) {
	var f domain.UnitFilter
	if tb := queryStrPtr(r, "tower_block"); tb != nil {
		v := domain.TowerBlock(*tb)
		f.TowerBlock = &v
	}
	if st := queryStrPtr(r, "status"); st != nil {
		v := domain.UnitStatus(*st)
		f.Status = &v
	}
	fl, err := queryIntPtr(r, "floor")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f.Floor = fl
	page, err := s.profiles.ListUnits(r.Context(), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleGetUnit(w http.ResponseWriter, r *http.Request) {
	id, err := pathInt(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	u, err := s.profiles.GetUnit(r.Context(), principalFrom(r.Context()), id)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, u)
}

func (s *Server) handleCreateUnit(w http.ResponseWriter, r *http.Request) {
	var in usecase.UnitInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	u, err := s.profiles.CreateUnit(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, u)
}

func (s *Server) handleUpdateUnit(w http.ResponseWriter, r *http.Request) {
	id, err := pathInt(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	var in usecase.UnitInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	u, err := s.profiles.UpdateUnit(r.Context(), id, in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, u)
}

func (s *Server) handleDeleteUnit(w http.ResponseWriter, r *http.Request) {
	id, err := pathInt(r, "id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	if err := s.profiles.DeleteUnit(r.Context(), id); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func (s *Server) handleListProfiles(w http.ResponseWriter, r *http.Request) {
	var f domain.ProfileFilter
	if role := queryStrPtr(r, "role"); role != nil {
		v := domain.Role(*role)
		f.Role = &v
	}
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f.UnitID = uid
	page, err := s.profiles.ListProfiles(r.Context(), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleGetProfile(w http.ResponseWriter, r *http.Request) {
	pr, err := s.profiles.GetProfile(r.Context(), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, pr)
}

func (s *Server) handleCreateProfile(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateProfileInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	pr, err := s.profiles.CreateProfile(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, pr)
}

func (s *Server) handleUpdateProfile(w http.ResponseWriter, r *http.Request) {
	var in usecase.UpdateProfileInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	pr, err := s.profiles.UpdateProfile(r.Context(), r.PathValue("id"), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, pr)
}

func (s *Server) handleDeleteProfile(w http.ResponseWriter, r *http.Request) {
	if err := s.profiles.DeleteProfile(r.Context(), principalFrom(r.Context()), r.PathValue("id")); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func (s *Server) handleListAccessCards(w http.ResponseWriter, r *http.Request) {
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	page, err := s.profiles.ListAccessCards(r.Context(), principalFrom(r.Context()), domain.AccessCardFilter{UnitID: uid}, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleCreateAccessCard(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateAccessCardInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	c, err := s.profiles.CreateAccessCard(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, c)
}

func (s *Server) handleUpdateAccessCard(w http.ResponseWriter, r *http.Request) {
	var in usecase.UpdateAccessCardInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	c, err := s.profiles.UpdateAccessCard(r.Context(), r.PathValue("id"), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, c)
}

func (s *Server) handleDeleteAccessCard(w http.ResponseWriter, r *http.Request) {
	if err := s.profiles.DeleteAccessCard(r.Context(), r.PathValue("id")); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}
