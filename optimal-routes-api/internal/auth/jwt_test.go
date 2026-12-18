package auth

import (
	"testing"
	"time"
)

var cfg = Config{Secret: []byte("test-secret-test-secret-test-secret!"), Issuer: "iss", Audience: "aud"}

func TestSignAndVerify(t *testing.T) {
	tk, err := Sign(cfg, "client-a", []string{"routes:compute", "x"}, time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	p, err := NewVerifier(cfg).Verify(tk)
	if err != nil {
		t.Fatal(err)
	}
	if p.Subject != "client-a" || !p.HasScope("routes:compute") || p.HasScope("admin") {
		t.Fatalf("principal inesperado: %+v", p)
	}
}

func TestVerifyRechazaAudienciaDistinta(t *testing.T) {
	other := cfg
	other.Audience = "otra-api"
	tk, _ := Sign(other, "c", nil, time.Minute)
	if _, err := NewVerifier(cfg).Verify(tk); err == nil {
		t.Fatal("esperaba error por audiencia")
	}
}

// Token emitido por el API Node (@hapi/jwt) con aud como string: debe ser compatible.
func TestVerifyTokenDelEmisorNode(t *testing.T) {
	tk, _ := Sign(cfg, "evolution-frontend", []string{"endorse:translate", "routes:compute"}, time.Minute)
	if _, err := NewVerifier(cfg).Verify(tk); err != nil {
		t.Fatal(err)
	}
}
