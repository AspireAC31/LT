"""Genera el diagrama TO-BE (draw.io) del reto de arquitectura."""
import sys
from xml.sax.saxutils import escape

OUT = sys.argv[1]

cells = []
edges = []

NEW = "fillColor=#E8F5E9;strokeColor=#2E7D32;"
MOD = "fillColor=#FFF3E0;strokeColor=#EF6C00;"
OLD = "fillColor=#FFFFFF;strokeColor=#1E88E5;"
BOX = "rounded=1;whiteSpace=wrap;html=1;fontSize=11;arcSize=8;strokeWidth=1.5;align=center;verticalAlign=middle;"


def group(id_, label, x, y, w, h, fill="#F1F8E9", stroke="#C5D9B5", dashed=False, font=12):
    style = (
        f"rounded=0;whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};"
        f"verticalAlign=top;align=left;spacingLeft=8;spacingTop=4;fontSize={font};fontStyle=1;"
        + ("dashed=1;" if dashed else "")
    )
    cells.append((id_, label, style, x, y, w, h))


def node(id_, stereo, title, sub, x, y, w, h, kind=OLD):
    label = f'<font color="#607D8B" style="font-size:9px">&laquo;{stereo}&raquo;</font><br><b>{title}</b>'
    if sub:
        label += f'<br><font style="font-size:9.5px" color="#37474F">{sub}</font>'
    cells.append((id_, label, BOX + kind, x, y, w, h))


def text(id_, html, x, y, w, h, style_extra=""):
    style = "text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;fontSize=10;spacing=6;" + style_extra
    cells.append((id_, html, style, x, y, w, h))


def edge(id_, src, dst, label="", dashed=False, color="#1E88E5", extra=""):
    style = (
        "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;"
        f"fontSize=9.5;strokeColor={color};fontColor=#263238;labelBackgroundColor=#FFFFFF;"
        "endArrow=block;endFill=1;strokeWidth=1.5;"
        + ("dashed=1;" if dashed else "")
        + extra
    )
    edges.append((id_, label, style, src, dst))


# ---------- Encabezado ----------
cells.append(("title", "<b>HLD TO-BE: Préstamos de Renta Particular</b> &mdash; desembolso asíncrono, idempotente y resiliente",
              "rounded=0;html=1;fillColor=#4A90E2;strokeColor=none;fontColor=#FFFFFF;fontSize=16;align=left;spacingLeft=16;",
              20, 20, 2070, 44))

# ---------- Actores ----------
group("lane", "", 20, 80, 150, 1170, fill="#DCE8F8", stroke="none")
actor = "shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor=#90A4AE;strokeColor=#607D8B;fontSize=11;"
cells.append(("client", "Clientes de<br>Renta Particular", actor, 75, 240, 40, 70))
cells.append(("ops", "Equipo de<br>Operaciones", actor, 75, 960, 40, 70))

# ---------- GCP ----------
group("gcp", "Google Cloud Platform", 190, 80, 1290, 770, fill="#F5F5F5", stroke="#BDBDBD", font=13)
group("edge_g", "Borde (nuevo)", 210, 120, 230, 320, fill="#FFFFFF", stroke="#C8E6C9")
node("armor", "security", "Cloud Armor", "WAF OWASP · rate limit por IP / cliente · bloqueo de bots", 225, 165, 200, 80, NEW)
node("lb", "network", "HTTPS Load Balancer", "TLS gestionado · reemplaza al Proxy expuesto", 225, 320, 200, 80, NEW)

group("zs", "INTERSEGURO-ZONA-PRIVADA · Zona Segura", 460, 110, 700, 330, fill="#F1F8E9", stroke="#AED581")
node("front", "site", "zona-segura-frontend", "Cloud Run (Vue) · Idempotency-Key (UUID) por intención · botón bloqueado · estado en vivo", 480, 160, 220, 95, MOD)
node("back", "service", "zona-segura-backend", "Cloud Run (Node) · POST &rArr; <b>202 Accepted</b> · GET estado / SSE", 780, 160, 210, 95, MOD)
node("relay", "job", "outbox-relay", "Change Streams &rArr; publica outbox pendiente (at-least-once)", 1010, 160, 135, 95, NEW)
node("portaldb", "database", "portal-db", "MongoDB (Compute Engine) · loan_requests: UNIQUE(idempotencyKey), UNIQUE parcial(póliza, cronograma) si estado activo · colección outbox", 700, 305, 290, 110, MOD)
node("secret", "security", "Secret Manager", "credenciales · claves", 1010, 315, 135, 70, NEW)

group("mvp", "GCP-MVP", 1180, 110, 280, 170, fill="#F1F8E9", stroke="#AED581")
node("cloudsql", "database", "is-caql-interface-ultimus", "Cloud SQL", 1200, 160, 240, 80, OLD)

group("async", "Procesamiento asíncrono (nuevo)", 460, 465, 1000, 360, fill="#FFFFFF", stroke="#C8E6C9")
node("topic_req", "Pub/Sub topic", "loan-disbursement-requests", "orderingKey = policyId · retención 7 días · solo IDs (sin PII)", 480, 515, 230, 95, NEW)
node("worker", "service", "disbursement-worker", "Cloud Run · push OIDC · max-instances = N (backpressure a INARI) · circuit breaker · timeout 120 s", 805, 510, 250, 105, NEW)
node("topic_evt", "Pub/Sub topic", "loan-disbursement-events", "APROBADO · RECHAZADO · EN_REVISIÓN", 1170, 515, 260, 95, NEW)
node("dlq", "Pub/Sub topic", "loan-disbursement-dlq", "tras 5 intentos (backoff exponencial 10 s &rarr; 600 s)", 480, 700, 230, 90, NEW)
node("monitoring", "observability", "Cloud Monitoring + Logging", "alertas: DLQ &gt; 0, backlog, edad del mensaje · traza por Idempotency-Key", 805, 700, 250, 90, NEW)
node("scheduler", "job", "Cloud Scheduler · reconciliador", "cada 5 min: solicitudes PROCESANDO &gt; 10 min &rArr; consulta estado en INARI", 1170, 700, 260, 90, NEW)

# ---------- Conectividad híbrida ----------
node("vpn", "network", "Cloud VPN / Interconnect", "Serverless VPC Access · tráfico privado · mTLS", 805, 862, 250, 50, NEW)

# ---------- On-premise ----------
group("vce", "IS-VCE (on-premise)", 190, 925, 1290, 325, fill="#F5F5F5", stroke="#BDBDBD", font=13)
group("inari", "VMWARE INARI (10.49.46.79)", 210, 960, 760, 275, fill="#FDECEA", stroke="#F5C6C0")
node("proxy_ops", "proxy", "Proxy INARI", "solo canal interno de Operaciones", 230, 995, 160, 70, OLD)
node("forms", "app", "ADMWR .net forms", "consulta / reconciliación manual", 230, 1135, 160, 75, OLD)
node("admwr", "service", "admwr-api", "Idempotency-Key obligatorio · insert-first transaccional · GET /prestamos/{key}/estado", 470, 990, 270, 100, MOD)
node("ultimus_api", "service", "ultimus-api", "incidente de pago idempotente (misma key)", 470, 1130, 270, 80, MOD)

group("tauro", "TAURO (10.49.46.80)", 990, 960, 470, 140, fill="#FDECEA", stroke="#F5C6C0")
node("tauro_db", "database", "admwr · SQL Server", "tabla disbursement_idempotency: PK(idempotency_key), UNIQUE(policy_id, schedule_id), estado, respuesta", 1010, 995, 430, 90, MOD)
group("sftp_g", "SFTP S42VP (10.49.46.81)", 990, 1115, 470, 120, fill="#FDECEA", stroke="#F5C6C0")
node("sftp", "folder", "SFTP_ASBANC", "", 1130, 1150, 190, 60, OLD)

# ---------- SaaS externos ----------
group("saas", "EXTERNAL SAAS", 1500, 80, 230, 1170, fill="#CFCFCF", stroke="#BDBDBD", font=12)
node("ultimus", "SaaS", "ULTIMUS", "", 1530, 320, 170, 70, OLD)
node("exactus", "SaaS", "EXACTUS", "", 1530, 460, 170, 70, OLD)
node("banks", "SFTP", "SFTP bancos", "BBVA · BCP · IBK · SCOTIA", 1530, 1140, 170, 80, OLD)

# ---------- Leyenda / decisiones ----------
legend = """<b style="font-size:13px">Flujo TO-BE</b><br>
<b>1.</b> El cliente solicita el préstamo (WAF + LB).<br>
<b>2.</b> El frontend envía <i>POST /v1/prestamos</i> con <b>Idempotency-Key</b> (UUID estable por intención; un reintento del usuario reutiliza la misma key).<br>
<b>3.</b> El backend inserta la solicitud (PENDIENTE) + evento outbox en <b>una transacción</b>. Si la key o (póliza, cronograma) activa ya existe &rArr; devuelve la solicitud existente: <b>no crea otra</b>.<br>
<b>4.</b> Responde <b>202 Accepted</b> {requestId} en &lt; 300 ms. El cliente ve &laquo;Solicitud recibida&raquo; y el estado en vivo (SSE / polling). Ya no depende de la latencia de INARI.<br>
<b>5.</b> outbox-relay publica en Pub/Sub (orderingKey = póliza).<br>
<b>6.</b> Pub/Sub entrega al worker (push OIDC), reintentos con backoff.<br>
<b>7.</b> El worker llama a admwr-api por red privada con la misma Idempotency-Key. Ante timeout / 502 <b>consulta el estado por key antes de reintentar</b>.<br>
<b>8.</b> admwr-api: INSERT en tabla de idempotencia (UNIQUE) y desembolso en la <b>misma transacción</b> SQL. Duplicado &rArr; devuelve la respuesta guardada.<br>
<b>9–10.</b> El resultado se publica en <i>events</i>; el backend actualiza estado y notifica (SSE / email).<br><br>
<b style="font-size:13px">Anti-duplicidad (defensa en profundidad)</b><br>
UI (botón + key) &rarr; portal-db (índices únicos) &rarr; Pub/Sub (orden por póliza) &rarr; admwr (idempotencia transaccional en TAURO). Aunque un mensaje llegue 2 veces, el desembolso se ejecuta <b>una sola vez</b>.<br><br>
<b style="font-size:13px">Resiliencia y concurrencia</b><br>
• Pub/Sub absorbe picos y lentitud de INARI (buffer durable).<br>
• max-instances del worker = límite de concurrencia hacia INARI.<br>
• Circuit breaker: si INARI falla, se pausa y no se satura.<br>
• DLQ + alerta + reconciliador; nada queda en estado incierto.<br>
• Máquina de estados con control optimista (campo version).<br><br>
<b style="font-size:13px">Seguridad</b><br>
Cloud Armor (WAF, rate limit) · JWT de sesión del cliente · cuentas de servicio con mínimo privilegio (backend solo publica, worker solo consume) · Pub/Sub push autenticado OIDC · Secret Manager · VPN/Interconnect + mTLS hacia on-prem · mensajes sin PII · auditoría en Cloud Logging.<br><br>
<b style="font-size:13px">Costo</b><br>
Servicios gestionados pay-per-use: Pub/Sub (10 GiB/mes gratis), Cloud Run con escala a cero, Scheduler (3 jobs gratis). Reutiliza portal-db, TAURO y la VPN existentes. Cambio on-prem acotado: 1 tabla + validación de key en admwr-api.<br><br>
<b style="font-size:13px">Leyenda</b><br>
<span style="background:#E8F5E9;border:1px solid #2E7D32">&nbsp;Nuevo&nbsp;</span>&nbsp;
<span style="background:#FFF3E0;border:1px solid #EF6C00">&nbsp;Modificado&nbsp;</span>&nbsp;
<span style="background:#FFFFFF;border:1px solid #1E88E5">&nbsp;Existente&nbsp;</span><br>
&rarr; síncrono &nbsp;&nbsp; - - &rarr; asíncrono / respuesta"""
cells.append(("legend_bg", "", "rounded=0;html=1;fillColor=#FFFFFF;strokeColor=#BDBDBD;", 1750, 80, 340, 1170))
text("legend", legend, 1755, 85, 330, 1160)

# ---------- Flujos ----------
GREEN = "#2E7D32"
RED = "#C62828"
edge("e1", "client", "armor", "1. Solicitar préstamo (HTTPS)")
edge("e2", "armor", "lb", "")
edge("e3", "lb", "front", "", extra="exitX=1;exitY=0.5;entryX=0;entryY=0.75;")
edge("e4", "front", "back", "2. POST /v1/prestamos<br>+ Idempotency-Key", extra="exitX=1;exitY=0.3;entryX=0;entryY=0.3;")
edge("e5", "back", "front", "4. 202 Accepted {requestId}<br>GET estado / SSE", dashed=True, extra="exitX=0;exitY=0.75;entryX=1;entryY=0.75;")
edge("e6", "back", "portaldb", "3. Insert atómico<br>(PENDIENTE + outbox)", extra="exitX=0.5;exitY=1;entryX=0.6;entryY=0;")
edge("e7", "portaldb", "relay", "change stream", dashed=True, extra="exitX=1;exitY=0.3;entryX=0.5;entryY=1;")
edge("e8", "relay", "topic_req", "5. Publicar (orderingKey = póliza)", dashed=True, color=GREEN,
     extra="exitX=1;exitY=0.5;entryX=0.5;entryY=0;")
edge("e9", "topic_req", "worker", "6. Push OIDC<br>(backoff exp.)", dashed=True, color=GREEN)
edge("e10", "worker", "vpn", "7. POST /prestamos + Idempotency-Key<br>(timeout/502 &rArr; GET estado por key)", color=GREEN)
edge("e11", "vpn", "admwr", "", color=GREEN, extra="exitX=0.5;exitY=1;entryX=0.5;entryY=0;")
edge("e12", "admwr", "tauro_db", "8. INSERT idempotencia +<br>desembolso (1 transacción)", color=GREEN)
edge("e13", "admwr", "ultimus_api", "Generar incidente pago")
edge("e14", "ultimus_api", "ultimus", "Registrar incidente pago", extra="exitX=1;exitY=0.3;entryX=0;entryY=0.5;")
edge("e14b", "ultimus_api", "cloudsql", "Registrar incidente", dashed=True, extra="exitX=1;exitY=0.7;entryX=1;entryY=0.5;")
edge("e15", "ultimus_api", "sftp", "Generar tramas ASBANC", extra="exitX=1;exitY=0.85;entryX=0;entryY=0.5;")
edge("e16", "banks", "sftp", "")
edge("e17", "ultimus", "exactus", "")
edge("e18", "worker", "topic_evt", "9. Resultado", dashed=True, color=GREEN)
edge("e19", "topic_evt", "back", "10. Actualiza estado<br>+ notifica cliente", dashed=True, color=GREEN,
     extra="exitX=0.5;exitY=0;entryX=0.75;entryY=1;")
edge("e20", "topic_req", "dlq", "agotó reintentos", dashed=True, color=RED)
edge("e21", "dlq", "monitoring", "alerta", dashed=True, color=RED)
edge("e22", "monitoring", "ops", "on-call / revisión manual", dashed=True, color=RED,
     extra="exitX=0.5;exitY=1;entryX=1;entryY=0.3;")
edge("e23", "scheduler", "worker", "reconciliar", dashed=True, color=GREEN, extra="exitX=0;exitY=0.5;entryX=1;entryY=0.8;")
edge("e24", "ops", "proxy_ops", "Consultar préstamos", extra="exitX=1;exitY=0.5;entryX=0;entryY=0.5;")
edge("e25", "proxy_ops", "forms", "")
edge("e26", "forms", "admwr", "", extra="exitX=1;exitY=0.5;entryX=0;entryY=0.8;")

# ---------- Serialización ----------
out = ['<mxfile host="app.diagrams.net" agent="generated" version="24.0.0">',
       '<diagram id="tobe" name="TO-BE Préstamos Renta Particular">',
       '<mxGraphModel dx="2100" dy="1270" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" '
       'fold="1" page="1" pageScale="1" pageWidth="2110" pageHeight="1270" math="0" shadow="0">',
       '<root>', '<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
for id_, label, style, x, y, w, h in cells:
    out.append(f'<mxCell id="{id_}" value="{escape(label, {chr(34): "&quot;"})}" style="{escape(style)}" vertex="1" parent="1">'
               f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
for id_, label, style, s, t in edges:
    out.append(f'<mxCell id="{id_}" value="{escape(label, {chr(34): "&quot;"})}" style="{escape(style)}" edge="1" parent="1" '
               f'source="{s}" target="{t}"><mxGeometry relative="1" as="geometry"/></mxCell>')
out += ['</root>', '</mxGraphModel>', '</diagram>', '</mxfile>']

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(out))
print("ok", len(cells), "cells", len(edges), "edges")
