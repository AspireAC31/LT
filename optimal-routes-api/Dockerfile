# ---- build ----
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# ---- runtime: imagen mínima, sin shell, usuario no root ----
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /out/server /app/server
COPY data /app/data
ENV PORT=8080 \
    APP_ENV=production \
    GRAPH_FILE=/app/data/lima-graph.json
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/app/server"]
