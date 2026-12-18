package httpapi

import (
	"log/slog"
	"net/http"

	"github.com/evolution/optimal-routes-api/internal/auth"
)

const (
	APIV1        = "/api/v1"
	ScopeCompute = "routes:compute"
	maxBodyBytes = 1 << 20 // 1 MiB
)

type RouterConfig struct {
	CORSOrigins []string
}

// NewRouter arma las rutas versionadas. Una v2 se registraría en paralelo sin
// romper a los clientes de v1.
func NewRouter(h *Handlers, verifier *auth.Verifier, cfg RouterConfig, log *slog.Logger) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", h.Health)
	mux.Handle("POST "+APIV1+"/routes/optimal", RequireJWT(verifier, ScopeCompute, http.HandlerFunc(h.OptimalRoute)))
	mux.Handle("GET "+APIV1+"/graph", RequireJWT(verifier, ScopeCompute, http.HandlerFunc(h.DefaultGraph)))

	return Logging(log, CORS(cfg.CORSOrigins, SecurityHeaders(maxBodyBytes, mux)))
}
