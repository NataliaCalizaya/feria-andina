# Plan: Estructura del módulo de pedidos — Feria Andina API

## Objetivo
Diseñar la estructura del módulo de pedidos en `api/` utilizando **Node.js, Express, TypeScript estricto y PostgreSQL**, alineada con [agents.md](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/agents.md), el [modelo-datos-mvp.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/modelo-datos-mvp.md) y el [contrato-rest-pedidos.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/contrato-rest-pedidos.md) aprobados, aplicando KISS y sin modificar archivos todavía.

---

## 1. Árbol de carpetas y archivos propuesto

```text
api/
└── src/
    ├── config/
    │   └── db.ts                        # Pool de conexiones PostgreSQL (pg) y helper de transacciones
    ├── errors/
    │   └── AppError.ts                  # Error de dominio/HTTP con statusCode, codigo y detalles opcionales
    ├── middlewares/
    │   └── errorHandler.ts              # Middleware global de errores HTTP (formato JSON uniforme)
    ├── routes/
    │   └── pedidos.routes.ts            # Definición de rutas HTTP (/pedidos, /:id, /:id/estado)
    ├── controllers/
    │   └── pedidos.controller.ts        # Recepción de req, llamada a service y armado de res HTTP
    ├── services/
    │   ├── validations/
    │   │   └── pedidos.validation.ts    # Validación de params y body según el contrato REST
    │   ├── types/
    │   │   └── pedidos.types.ts         # Tipos e interfaces estrictos del dominio (sin any)
    │   └── pedidos.service.ts           # Lógica de negocio, transacciones SQL, stock y cálculo de total
    ├── tests/
    │   └── pedidos/
    │       ├── pedidos.validation.test.ts
    │       └── pedidos.service.test.ts
    └── app.ts                           # Configuración de Express, montaje de rutas y errorHandler
```

> [!NOTE]
> Se evita agregar capas como `repositories/` o `mappers/` separados (KISS): `pedidos.service.ts` ejecuta directamente las consultas parametrizadas de PostgreSQL dentro de la transacción, ya que el MVP tiene un único módulo y consultas acotadas.

---

## 2. Responsabilidad de cada archivo

| Archivo | Capa | Responsabilidad |
| :--- | :--- | :--- |
| `routes/pedidos.routes.ts` | `routes/` | Declara el `Router` de Express y enlaza `POST /pedidos`, `GET /pedidos/:id` y `PATCH /pedidos/:id/estado` con los métodos de `pedidos.controller.ts`. |
| `services/validations/pedidos.validation.ts` | `services/validations/` | Valida tipos, rangos y campos obligatorios/opcionales de entrada (`:id`, `cooperativa_id`, `cliente_id`, `items[]`, `descuento` entre `0` y `1`, y `estado` dentro de los 4 permitidos). Lanza `AppError` (`400` o `422`) ante datos inválidos. |
| `controllers/pedidos.controller.ts` | `controllers/` | Extrae `req.params` y `req.body`, invoca las validaciones, delega la operación a `pedidos.service.ts` y devuelve la respuesta HTTP con el status code del contrato (`201`, `200`). No contiene SQL ni reglas de negocio. |
| `services/pedidos.service.ts` | `services/` | Implementa las reglas de negocio: verificación de cooperativa/cliente/productos activos, consistencia cooperativa–pedido–producto, control y descuento/restitución de stock dentro de transacciones SQL, snapshot de `precio_unitario`, cálculo de `total` a 2 decimales y transiciones de estado válidas. |
| `services/types/pedidos.types.ts` | `services/types/` | Define interfaces estrictas en español (`EstadoPedido`, `CrearPedidoInput`, `ItemPedidoInput`, `PedidoDetalle`, `DetalleError`, etc.) para evitar `any` en todas las capas. |
| `errors/AppError.ts` | `errors/` | Clase de error tipada (`statusCode`, `codigo`, `message`, `detalles?`) usada por `validations/` y `services/` para expresar errores esperados del contrato. |
| `middlewares/errorHandler.ts` | `middlewares/` | Middleware final de Express `(err, req, res, next)` que transforma `AppError` (y errores inesperados como `500`) al formato JSON uniforme `{ error: { codigo, mensaje, detalles? } }`. |
| `config/db.ts` | `config/` | Expone el `Pool` de PostgreSQL y un helper simple para ejecutar bloques `BEGIN / COMMIT / ROLLBACK`. |
| `app.ts` | raíz `src/` | Registra `express.json()`, monta `/pedidos` y coloca `errorHandler` al final de la cadena. |
| `tests/pedidos/*.test.ts` | `tests/pedidos/` | Pruebas unitarias/de integración con Vitest organizadas por dominio dentro de `tests/`, según `AGENTS.md`. |

---

## 3. Recorrido de una solicitud (ejemplo: `POST /pedidos`)

```mermaid
sequenceDiagram
    participant C as Cliente HTTP
    participant R as pedidos.routes.ts
    participant V as pedidos.validation.ts
    participant Ctrl as pedidos.controller.ts
    participant S as pedidos.service.ts
    participant DB as PostgreSQL (db.ts)
    participant E as errorHandler.ts

    C->>R: POST /pedidos + JSON body
    R->>Ctrl: crearPedido(req, res, next)
    Ctrl->>V: validarCrearPedido(req.body)
    alt Datos inválidos (400 / 422)
        V-->>Ctrl: lanza AppError
        Ctrl->>E: next(err)
        E-->>C: JSON uniforme { error }
    else Datos válidos
        Ctrl->>S: crearPedido(input)
        S->>DB: BEGIN
        S->>DB: Verifica cooperativa activa y cliente existente
        S->>DB: SELECT ... FOR UPDATE sobre productos
        S->>DB: Verifica pertenencia a cooperativa, stock y activo
        S->>DB: UPDATE productos SET stock = stock - cantidad
        S->>DB: INSERT INTO pedidos + INSERT INTO items_pedido
        S->>DB: COMMIT
        DB-->>S: Datos persistidos
        S-->>Ctrl: Pedido creado + total calculado
        Ctrl-->>C: 201 Created + JSON del pedido
    end
```

1. **Ruta (`pedidos.routes.ts`):** recibe `POST /pedidos` y delega en `pedidosController.crear`.
2. **Controlador + Validación (`pedidos.controller.ts` -> `pedidos.validation.ts`):** valida estructura y tipos del body. Si falla, pasa el error a `next(err)`.
3. **Servicio (`pedidos.service.ts`):** abre una transacción en PostgreSQL, valida reglas de negocio, bloquea las filas de `productos` (`FOR UPDATE`), verifica stock, descuenta unidades, inserta `pedidos` e `items_pedido` con `precio_unitario` actual y calcula el `total` a 2 decimales.
4. **Respuesta (`pedidos.controller.ts`):** envía `201 Created` con el JSON definido en el contrato. Si ocurre un error en cualquier paso, `ROLLBACK` automático y `next(err)`.

---

## 4. ¿Dónde se comprueba el stock?

La comprobación de stock se realiza exclusivamente en **`pedidos.service.ts`** (capa `services/`), dentro de la transacción de PostgreSQL:
- **En `POST /pedidos`:**
  1. Se bloquean los productos involucrados con `SELECT id, cooperativa_id, precio, stock, activo FROM productos WHERE id = ANY($1) FOR UPDATE` para evitar condiciones de carrera entre pedidos concurrentes.
  2. Se verifica `producto.stock >= item.cantidad`. Si no alcanza, se lanza `AppError(409, "STOCK_INSUFICIENTE", ..., detalles)` y se ejecuta `ROLLBACK`.
  3. Si alcanza, se actualiza `stock = stock - item.cantidad` antes de confirmar (`COMMIT`).
- **En `PATCH /pedidos/:id/estado`:**
  - Al pasar un pedido a `'cancelado'` desde `'pendiente'` o `'confirmado'`, dentro de una transacción se restituye `stock = stock + item.cantidad` para cada ítem del pedido.

---

## 5. ¿Dónde se manejan las excepciones y errores HTTP?

1. **Origen de errores esperados (`validations/` y `services/`):**
   - `pedidos.validation.ts` lanza `AppError` con `400` (tipos/JSON/parámetro `:id` inválido) o `422` (`items` vacío, `cantidad <= 0`, `descuento` fuera de `[0, 1]`, `estado` inválido, duplicados).
   - `pedidos.service.ts` lanza `AppError` con `404` (`PEDIDO_NO_ENCONTRADO`, cooperativa/cliente/producto inexistente) o `409` (`STOCK_INSUFICIENTE`, `TRANSICION_ESTADO_INVALIDA`, cooperativa/producto inactivo, producto de otra cooperativa).
2. **Propagación (`controllers/`):**
   - Los métodos de `pedidos.controller.ts` envuelven su ejecución con `try/catch` (o un helper `asyncHandler`) y reenvían cualquier error mediante `next(error)`.
3. **Formateo centralizado (`middlewares/errorHandler.ts`):**
   - Es el **único lugar** que serializa errores a HTTP JSON:
     - Si `error instanceof AppError`, responde con `error.statusCode` y `{ error: { codigo, mensaje, detalles? } }`.
     - Si es un error de sintaxis JSON (`SyntaxError` de `express.json()`), responde `400`.
     - Si es un error no controlado de PostgreSQL o del sistema, lo registra en consola y responde `500` con `{ error: { codigo: "ERROR_INTERNO", mensaje: "Error interno del servidor." } }` sin filtrar detalles internos.

---

## 6. Relación entre componentes y contrato aprobado

| Elemento del contrato aprobado | Componente responsable |
| :--- | :--- |
| Rutas y métodos (`POST /pedidos`, `GET /pedidos/:id`, `PATCH /pedidos/:id/estado`) | `pedidos.routes.ts` |
| Parámetro `:id` y esquema de entrada (`cooperativa_id`, `cliente_id`, `items[]`, `descuento`, `estado`) | `pedidos.validation.ts` + `pedidos.types.ts` |
| Códigos HTTP de éxito (`201`, `200`) y formato de respuesta | `pedidos.controller.ts` |
| Stock disponible, `precio_unitario` snapshot, `total` calculado, consistencia de cooperativa, transiciones de estado | `pedidos.service.ts` |
| Formato uniforme de error `{ error: { codigo, mensaje, detalles? } }` y códigos `400/404/409/422/500` | `AppError.ts` + `errorHandler.ts` |
