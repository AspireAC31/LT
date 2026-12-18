#!/bin/sh
# Genera config.js con las URLs de los APIs a partir de variables de entorno, para
# que la misma imagen sirva en cualquier ambiente (dev, qa, prod).
set -eu
cat > /usr/share/nginx/html/config.js <<EOF
window.__APP_CONFIG__ = {
  endorseApiUrl: '${ENDORSE_API_URL}',
  routesApiUrl: '${ROUTES_API_URL}',
};
EOF
echo "runtime config: endorse=${ENDORSE_API_URL} routes=${ROUTES_API_URL}"
