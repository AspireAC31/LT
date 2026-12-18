# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---- runtime: nginx sirviendo estáticos ----
FROM nginx:1.27-alpine
# La imagen oficial aplica envsubst a /etc/nginx/templates/*.template (usa $PORT de Cloud Run)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
ENV PORT=8080 \
    ENDORSE_API_URL=http://localhost:3000 \
    ROUTES_API_URL=http://localhost:8090
EXPOSE 8080
