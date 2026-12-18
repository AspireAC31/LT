#!/usr/bin/env bash
# Despliegue en Google Cloud Run (capa gratuita) de los 3 componentes del reto.
#
# Requisitos: gcloud autenticado (gcloud auth login) y un proyecto con facturación
# habilitada (Cloud Run free tier: 2M requests/mes, 360k vCPU-s, 180k GiB-s).
#
# Uso:
#   export PROJECT_ID=mi-proyecto REGION=us-central1
#   export DATABASE_URL='postgres://user:pass@host:5432/db'   # opcional (ver README)
#   ./deploy/gcp/deploy.sh
set -euo pipefail

: "${PROJECT_ID:?Defina PROJECT_ID}"
REGION="${REGION:-us-central1}"
REPO="${REPO:-evolution}"
TAG="${TAG:-$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
REGISTRY="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

gcloud config set project "$PROJECT_ID" >/dev/null

echo "==> Habilitando APIs"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  cloudbuild.googleapis.com secretmanager.googleapis.com

echo "==> Artifact Registry"
gcloud artifacts repositories describe "$REPO" --location "$REGION" >/dev/null 2>&1 ||
  gcloud artifacts repositories create "$REPO" --repository-format docker --location "$REGION"

# ---------- Secretos (Secret Manager) ----------
upsert_secret() { # name value
  if gcloud secrets describe "$1" >/dev/null 2>&1; then
    printf '%s' "$2" | gcloud secrets versions add "$1" --data-file=- >/dev/null
  else
    printf '%s' "$2" | gcloud secrets create "$1" --data-file=- --replication-policy automatic >/dev/null
  fi
}
if ! gcloud secrets describe evolution-jwt-secret >/dev/null 2>&1; then
  upsert_secret evolution-jwt-secret "$(openssl rand -base64 48)"
fi
if ! gcloud secrets describe evolution-auth-clients >/dev/null 2>&1; then
  CLIENT_SECRET="$(openssl rand -hex 24)"
  upsert_secret evolution-auth-clients \
    "[{\"clientId\":\"evolution-frontend\",\"clientSecret\":\"${CLIENT_SECRET}\",\"scopes\":[\"endorse:translate\",\"templates:read\",\"routes:compute\"]}]"
  echo "    clientSecret generado para evolution-frontend: ${CLIENT_SECRET} (guárdelo)"
fi
DB_FLAGS=(--set-env-vars "DB_TYPE=sqljs")
if [[ -n "${DATABASE_URL:-}" ]]; then
  upsert_secret evolution-database-url "$DATABASE_URL"
  DB_FLAGS=(--set-env-vars "DB_TYPE=postgres,DB_SSL=true" --set-secrets "DATABASE_URL=evolution-database-url:latest")
fi

PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format 'value(projectNumber)')"
RUNTIME_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
for s in evolution-jwt-secret evolution-auth-clients evolution-database-url; do
  gcloud secrets describe "$s" >/dev/null 2>&1 &&
    gcloud secrets add-iam-policy-binding "$s" --member "serviceAccount:${RUNTIME_SA}" \
      --role roles/secretmanager.secretAccessor >/dev/null
done

build() { # dir image
  echo "==> Build $2:$TAG"
  gcloud builds submit "$ROOT/$1" --tag "$REGISTRY/$2:$TAG" --quiet
}

COMMON=(--region "$REGION" --platform managed --allow-unauthenticated --min-instances 0 --max-instances 3 --quiet)

# ---------- API de endosos ----------
build endorse-translator-api endorse-api
gcloud run deploy endorse-api --image "$REGISTRY/endorse-api:$TAG" "${COMMON[@]}" \
  --memory 512Mi --cpu 1 \
  --set-env-vars "NODE_ENV=production,JWT_ISSUER=interseguro-evolution-auth,JWT_AUDIENCE=interseguro-evolution-apis" \
  --set-secrets "JWT_SECRET=evolution-jwt-secret:latest,AUTH_CLIENTS=evolution-auth-clients:latest" \
  "${DB_FLAGS[@]}"
ENDORSE_URL="$(gcloud run services describe endorse-api --region "$REGION" --format 'value(status.url)')"

# ---------- API de rutas ----------
build optimal-routes-api routes-api
gcloud run deploy routes-api --image "$REGISTRY/routes-api:$TAG" "${COMMON[@]}" \
  --memory 256Mi --cpu 1 \
  --set-env-vars "APP_ENV=production,JWT_ISSUER=interseguro-evolution-auth,JWT_AUDIENCE=interseguro-evolution-apis" \
  --set-secrets "JWT_SECRET=evolution-jwt-secret:latest"
ROUTES_URL="$(gcloud run services describe routes-api --region "$REGION" --format 'value(status.url)')"

# ---------- Frontend ----------
build frontend frontend
gcloud run deploy frontend --image "$REGISTRY/frontend:$TAG" "${COMMON[@]}" \
  --memory 256Mi --cpu 1 \
  --set-env-vars "ENDORSE_API_URL=${ENDORSE_URL},ROUTES_API_URL=${ROUTES_URL}"
FRONT_URL="$(gcloud run services describe frontend --region "$REGION" --format 'value(status.url)')"

# CORS restringido al dominio real del frontend. Cloud Run publica cada servicio en
# dos URLs (la clásica con hash y la determinista con el número de proyecto): se permiten ambas.
FRONT_ORIGINS="${FRONT_URL},https://frontend-${PROJECT_NUMBER}.${REGION}.run.app"
gcloud run services update endorse-api --region "$REGION" --update-env-vars "^##^CORS_ORIGINS=${FRONT_ORIGINS}" --quiet
gcloud run services update routes-api --region "$REGION" --update-env-vars "^##^CORS_ORIGINS=${FRONT_ORIGINS}" --quiet

cat <<EOF

Despliegue completado
  Frontend     : ${FRONT_URL}
  Endosos API  : ${ENDORSE_URL}   (Swagger: ${ENDORSE_URL}/docs)
  Rutas API    : ${ROUTES_URL}
EOF
