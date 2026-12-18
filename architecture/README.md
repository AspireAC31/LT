# Reto 3 · Arquitectura TO-BE: Préstamos de Renta Particular

Diagrama: [`prestamos-renta-particular-TO-BE.drawio`](prestamos-renta-particular-TO-BE.drawio). Se abre en [app.diagrams.net](https://app.diagrams.net) o con la extensión *Draw.io Integration* de VS Code. El script [`generate_drawio.py`](generate_drawio.py) lo regenera.

## 1. Diagnóstico (AS-IS)

| Síntoma | Causa raíz |
|---|---|
| El cliente recibe 502 aunque el préstamo se desembolsa | El canal es **síncrono de punta a punta**: el timeout del proxy de INARI es menor que el tiempo real de admwr. El proxy corta la conexión, pero admwr sigue procesando. |
| Desembolsos duplicados | **No hay idempotencia**: cada reintento del cliente es una operación nueva para admwr, y nada en la cadena detecta que la anterior sigue en curso o ya terminó. |
| Mala experiencia | La UI solo conoce dos estados (éxito o error) y no tiene un estado **"en proceso"**. |

Subir el timeout del proxy solo esconde el problema. Mientras exista un reintento sin idempotencia, el duplicado sigue siendo posible: basta un doble clic, un reintento de red o un timeout del navegador.

## 2. Principios de la solución

1. **Desacoplar la experiencia del cliente de la latencia de INARI**: el backend responde `202 Accepted` y el desembolso se procesa de forma asíncrona con una cola durable (Pub/Sub).
2. **Idempotencia de punta a punta (defensa en profundidad)**: una misma *intención de préstamo* lleva la misma `Idempotency-Key` en todas las capas. Las capas que persisten la verifican con restricciones `UNIQUE` en BD, no con validaciones en memoria.
3. **No reintentar a ciegas**: ante timeout o 502, primero se **consulta el estado por key** y solo se reintenta si la operación no existe.
4. **Ningún estado queda incierto**: hay DLQ, alertas y un reconciliador periódico.

## 3. Flujo TO-BE

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant F as zona-segura-frontend
    participant B as zona-segura-backend
    participant M as portal-db (Mongo)
    participant Q as Pub/Sub requests
    participant W as disbursement-worker
    participant A as admwr-api (INARI)
    participant T as TAURO (SQL Server)

    C->>F: Solicitar préstamo
    F->>F: Idempotency-Key = UUID (por intención, persistido en sessionStorage)
    F->>B: POST /v1/prestamos (Idempotency-Key)
    B->>M: insert loan_request PENDIENTE + outbox (1 transacción, índices UNIQUE)
    alt key o (póliza, cronograma) activo ya existe
        M-->>B: duplicate key
        B-->>F: 200 {requestId existente, estado actual}
    else nueva
        B-->>F: 202 Accepted {requestId}
    end
    F-->>C: "Solicitud recibida" + estado en vivo (SSE / polling)
    B--)Q: outbox-relay publica (orderingKey = policyId)
    Q--)W: push OIDC (reintento con backoff)
    W->>A: POST /prestamos (Idempotency-Key), timeout 120 s
    A->>T: BEGIN · INSERT disbursement_idempotency (PK key) · desembolso · COMMIT
    alt key ya procesada
        T-->>A: violación PK
        A-->>W: 200 respuesta almacenada (no re-ejecuta)
    end
    opt timeout / 502
        W->>A: GET /prestamos/{key}/estado
        Note over W,A: Solo si NO existe se reintenta (con la misma key)
    end
    W--)B: evento resultado (Pub/Sub events)
    B->>M: estado APROBADO / RECHAZADO (control optimista por version)
    B-->>F: SSE / notificación email
```

### Máquina de estados de `loan_request`

`PENDIENTE → PROCESANDO → APROBADO | RECHAZADO | EN_REVISIÓN`

Cada transición es un `updateOne({ _id, version, estado: <origen> }, { $set: …, $inc: { version: 1 } })`. Si dos procesos intentan transicionar a la vez, solo uno gana (control optimista de concurrencia).

## 4. Respuesta a los criterios

### Escalabilidad
- Cloud Run (frontend, backend, worker) escala horizontalmente y a cero.
- Pub/Sub desacopla la ingesta (miles de req/s) del procesamiento, que está limitado por la capacidad real de INARI.
- `max-instances` del worker hace de **backpressure**: INARI nunca recibe más concurrencia de la que soporta, y los picos se encolan en vez de convertirse en timeouts.

### Resiliencia y reintentos
- Reintentos con **backoff exponencial** (10 s → 600 s) en la suscripción. Tras 5 intentos el mensaje va a la **DLQ**, que dispara una alerta en Cloud Monitoring y queda para revisión de Operaciones.
- **Circuit breaker** en el worker: si INARI falla de forma sostenida, se abre el circuito y los mensajes se nack-ean con retraso en lugar de saturar el backend.
- **Consulta de estado antes de reintentar** (`GET /prestamos/{key}/estado`), que corrige exactamente la causa del AS-IS.
- **Reconciliador** (Cloud Scheduler cada 5 min): las solicitudes en `PROCESANDO` por más de 10 min se consultan en INARI y se cierran.
- **Transactional outbox**: la solicitud y su evento se guardan en la misma transacción, así no se pierden mensajes si Pub/Sub no está disponible en ese instante.

### Control de concurrencia
| Capa | Mecanismo |
|---|---|
| Frontend | Botón deshabilitado al enviar. La key se mantiene estable mientras la intención no cambie. |
| portal-db | `UNIQUE(idempotencyKey)` + índice único parcial `(policyId, scheduleId)` con `estado ∈ {PENDIENTE, PROCESANDO}`, lo que permite **una sola solicitud activa por póliza y cronograma**. |
| Pub/Sub | `orderingKey = policyId`: los mensajes de una misma póliza se procesan en serie. |
| admwr-api / TAURO | Tabla `disbursement_idempotency (idempotency_key PK, policy_id, schedule_id UNIQUE, estado, respuesta, created_at)`. Se inserta primero y se desembolsa en **la misma transacción**. Un duplicado viola la PK y se devuelve la respuesta guardada. Es la última línea de defensa, la más cercana al dinero. |
| Estados | Control optimista con campo `version`. |

Pub/Sub garantiza entrega *at-least-once*, y la idempotencia transaccional en TAURO convierte eso en **efecto exactly-once** sobre el desembolso.

### Seguridad
- **Cloud Armor** (WAF OWASP, rate limit por IP/cliente) y **HTTPS LB** con TLS gestionado.
- Sesión del cliente con JWT. El `requestId` solo es consultable por su dueño.
- **Mínimo privilegio**: el backend solo tiene `pubsub.publisher` en *requests*, el worker solo `subscriber`, y cada servicio usa su propia cuenta de servicio.
- Push de Pub/Sub autenticado con **OIDC**. El worker no es público (`--no-allow-unauthenticated`).
- Conexión a on-prem por **Cloud VPN / Interconnect** con mTLS. admwr-api no se expone a internet.
- **Secret Manager** para credenciales. Los mensajes solo llevan IDs (sin PII).
- Auditoría en Cloud Logging. La traza se correlaciona por `Idempotency-Key`.

### Costo de implementación
- Todo lo nuevo es gestionado y *pay-per-use*: Pub/Sub (10 GiB/mes gratis), Cloud Run con escala a cero, Cloud Scheduler (3 jobs gratis) y Cloud Armor (costo por política y regla).
- Se **reutiliza** lo existente: portal-db, TAURO, la VPN y los servicios on-prem.
- El cambio on-prem es acotado: **1 tabla** y la validación de `Idempotency-Key` en admwr-api (y ultimus-api), más el endpoint de consulta de estado.
- **Implementación incremental**, ordenada por impacto/costo:
  1. Idempotency-Key + tabla de idempotencia en admwr. Esto **elimina los duplicados** aunque el flujo siga siendo síncrono.
  2. `202 Accepted` + Pub/Sub + worker, que desacopla la experiencia del cliente.
  3. Reconciliador, DLQ y alertas para el cierre operativo.
