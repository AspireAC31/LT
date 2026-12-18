// Package config carga la configuración desde variables de entorno (12-factor).
package config

import (
	"errors"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Port        string
	Env         string
	JWTSecret   string
	JWTIssuer   string
	JWTAudience string
	GraphFile   string
	CORSOrigins []string
	MaxNodes    int
}

const devSecret = "dev-only-secret-change-me-please-32chars!!"

func Load() (Config, error) {
	env := get("APP_ENV", "development")
	secret := os.Getenv("JWT_SECRET")
	if secret == "" && env != "production" {
		secret = devSecret
	}
	if len(secret) < 32 {
		return Config{}, errors.New("JWT_SECRET debe tener al menos 32 caracteres")
	}
	maxNodes, err := strconv.Atoi(get("MAX_GRAPH_NODES", "5000"))
	if err != nil {
		return Config{}, errors.New("MAX_GRAPH_NODES inválido")
	}
	return Config{
		Port:        get("PORT", "8090"),
		Env:         env,
		JWTSecret:   secret,
		JWTIssuer:   get("JWT_ISSUER", "interseguro-evolution-auth"),
		JWTAudience: get("JWT_AUDIENCE", "interseguro-evolution-apis"),
		GraphFile:   get("GRAPH_FILE", "data/lima-graph.json"),
		CORSOrigins: strings.Split(get("CORS_ORIGINS", "*"), ","),
		MaxNodes:    maxNodes,
	}, nil
}

func get(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
