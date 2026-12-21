// Package handlers turns HTTP requests into module calls. It owns the request
// shapes and the status codes; it owns no business rule, no route and no
// middleware. The route table lives in the command that mounts it.
package handlers

import (
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/dimasbaguspm/spenicle/internal/common/clock"
	"github.com/dimasbaguspm/spenicle/internal/common/config"
	"github.com/dimasbaguspm/spenicle/internal/common/httpx"
	"github.com/dimasbaguspm/spenicle/internal/common/ratelimit"
)

type Server struct {
	deps       Deps
	location   *time.Location
	ipResolver *httpx.IPResolver
}

func New(deps Deps) *Server {
	if deps.PasswordLimiter == nil {
		deps.PasswordLimiter = ratelimit.New(ratelimit.Config{
			Window:      config.DefaultAuthWindow,
			MaxPerKey:   config.DefaultAuthPerIPFailures,
			MaxGlobal:   config.DefaultAuthGlobalFailures,
			MaxInFlight: config.DefaultAuthMaxInFlight,
			MaxKeys:     config.DefaultAuthMaxKeys,
		}, clock.System{}.Now)
	}

	return &Server{
		deps:       deps,
		location:   loadLocation(deps.Timezone),
		ipResolver: deps.IPResolver,
	}
}

func loadLocation(name string) *time.Location {
	if name == "" {
		return time.UTC
	}

	loc, err := time.LoadLocation(name)
	if err != nil {
		return time.UTC
	}

	return loc
}

func (s *Server) NotFound(w http.ResponseWriter, r *http.Request) {
	httpx.WriteError(w, http.StatusNotFound, "not_found", "no route for "+r.Method+" "+r.URL.Path)
}

func (s *Server) beginPasswordAttempt(w http.ResponseWriter, r *http.Request) (func(bool), bool) {
	finish, retry, ok := s.deps.PasswordLimiter.Begin(s.clientIP(r))
	if ok {
		return finish, true
	}

	seconds := max(1, int(math.Ceil(retry.Seconds())))
	w.Header().Set("Retry-After", strconv.Itoa(seconds))
	httpx.WriteError(w, http.StatusTooManyRequests, "rate_limited",
		"too many password attempts; try again later")

	return nil, false
}
