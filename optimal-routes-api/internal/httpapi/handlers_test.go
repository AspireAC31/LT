package httpapi

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/evolution/optimal-routes-api/internal/auth"
	"github.com/evolution/optimal-routes-api/internal/graph"
	"github.com/evolution/optimal-routes-api/internal/routing"
)

var authCfg = auth.Config{Secret: []byte("test-secret-test-secret-test-secret!"), Issuer: "iss", Audience: "aud"}

const exampleBody = `{
  "accidentLocation": "San Isidro",
  "depots": ["Miraflores", "Ate"],
  "graph": {
    "Miraflores": { "San Isidro": 7, "Barranco": 3 },
    "San Isidro": { "Miraflores": 7, "Lince": 4 },
    "Barranco": { "Miraflores": 3, "Surco": 5 },
    "Lince": { "San Isidro": 4, "Surco": 6 },
    "Surco": { "Barranco": 5, "Lince": 6, "Ate": 10 },
    "Ate": { "Surco": 10 }
  }
}`

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	svc := routing.NewService(routing.StaticProvider{G: graph.Graph{"A": {"B": 1}}}, 0)
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	srv := httptest.NewServer(NewRouter(NewHandlers(svc, log), auth.NewVerifier(authCfg), RouterConfig{CORSOrigins: []string{"http://localhost:5173"}}, log))
	t.Cleanup(srv.Close)
	return srv
}

func token(t *testing.T, cfg auth.Config, scopes []string, ttl time.Duration) string {
	t.Helper()
	tk, err := auth.Sign(cfg, "tester", scopes, ttl)
	if err != nil {
		t.Fatal(err)
	}
	return tk
}

func post(t *testing.T, url, body, bearer string) (*http.Response, map[string]any) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, url, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if bearer != "" {
		req.Header.Set("Authorization", "Bearer "+bearer)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out map[string]any
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res, out
}

func TestOptimalRoute_EjemploDelEnunciado(t *testing.T) {
	srv := newTestServer(t)
	res, body := post(t, srv.URL+"/api/v1/routes/optimal", exampleBody, token(t, authCfg, []string{ScopeCompute}, time.Minute))
	if res.StatusCode != http.StatusOK {
		t.Fatalf("status %d body %v", res.StatusCode, body)
	}
	want := map[string]any{"fromDepot": "Miraflores", "to": "San Isidro", "path": []any{"Miraflores", "San Isidro"}, "distance": float64(7)}
	for k, v := range want {
		if !jsonEqual(body[k], v) {
			t.Fatalf("%s = %v, want %v", k, body[k], v)
		}
	}
}

func TestOptimalRoute_Seguridad(t *testing.T) {
	srv := newTestServer(t)
	url := srv.URL + "/api/v1/routes/optimal"
	otherIssuer := authCfg
	otherIssuer.Issuer = "otro"
	wrongSecret := authCfg
	wrongSecret.Secret = []byte("otro-secreto-otro-secreto-otro-secreto")

	cases := []struct {
		name   string
		bearer string
		status int
	}{
		{"sin token", "", http.StatusUnauthorized},
		{"token basura", "abc.def.ghi", http.StatusUnauthorized},
		{"firma inválida", token(t, wrongSecret, []string{ScopeCompute}, time.Minute), http.StatusUnauthorized},
		{"issuer inválido", token(t, otherIssuer, []string{ScopeCompute}, time.Minute), http.StatusUnauthorized},
		{"expirado", token(t, authCfg, []string{ScopeCompute}, -time.Hour), http.StatusUnauthorized},
		{"sin scope", token(t, authCfg, []string{"endorse:translate"}, time.Minute), http.StatusForbidden},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			res, _ := post(t, url, exampleBody, tc.bearer)
			if res.StatusCode != tc.status {
				t.Fatalf("status %d, want %d", res.StatusCode, tc.status)
			}
		})
	}
}

func TestOptimalRoute_ErroresControlados(t *testing.T) {
	srv := newTestServer(t)
	tk := token(t, authCfg, []string{ScopeCompute}, time.Minute)
	cases := []struct {
		name, body, code string
		status           int
	}{
		{"json inválido", `{`, routing.CodeInvalidRequest, 400},
		{"campo desconocido", `{"accidentLocation":"B","depots":["A"],"foo":1}`, routing.CodeInvalidRequest, 400},
		{"inalcanzable", `{"accidentLocation":"A","depots":["B"]}`, routing.CodeAccidentUnreached, 422},
		{"distrito desconocido", `{"accidentLocation":"Z","depots":["A"]}`, routing.CodeUnknownLocation, 422},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			res, body := post(t, srv.URL+"/api/v1/routes/optimal", tc.body, tk)
			if res.StatusCode != tc.status || body["code"] != tc.code {
				t.Fatalf("status %d code %v, want %d %s", res.StatusCode, body["code"], tc.status, tc.code)
			}
		})
	}
}

func TestHealthYCORS(t *testing.T) {
	srv := newTestServer(t)
	res, err := http.Get(srv.URL + "/health")
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("health: %v %v", err, res)
	}
	req, _ := http.NewRequest(http.MethodOptions, srv.URL+"/api/v1/routes/optimal", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	res, err = http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusNoContent || res.Header.Get("Access-Control-Allow-Origin") != "http://localhost:5173" {
		t.Fatalf("preflight CORS inválido: %v %v", err, res.Header)
	}
}

func TestDefaultGraph(t *testing.T) {
	srv := newTestServer(t)
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/v1/graph", nil)
	req.Header.Set("Authorization", "Bearer "+token(t, authCfg, []string{ScopeCompute}, time.Minute))
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("graph: %v %v", err, res)
	}
}

func jsonEqual(a, b any) bool {
	ja, _ := json.Marshal(a)
	jb, _ := json.Marshal(b)
	return string(ja) == string(jb)
}
