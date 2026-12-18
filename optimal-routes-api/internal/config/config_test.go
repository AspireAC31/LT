package config

import "testing"

func TestLoadDefaults(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("JWT_SECRET", "")
	c, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if c.Port != "8090" || c.GraphFile != "data/lima-graph.json" || c.MaxNodes != 5000 {
		t.Fatalf("defaults inesperados: %+v", c)
	}
}

func TestLoadExigeSecretoEnProduccion(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("JWT_SECRET", "")
	if _, err := Load(); err == nil {
		t.Fatal("esperaba error sin JWT_SECRET en producción")
	}
	t.Setenv("JWT_SECRET", "corto")
	if _, err := Load(); err == nil {
		t.Fatal("esperaba error con secreto corto")
	}
}
