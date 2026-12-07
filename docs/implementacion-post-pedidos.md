# Plan de implementación: `POST /pedidos` — Feria Andina API

## Objetivo
Implementar el endpoint `POST /pedidos` en `api/src/` siguiendo estrictamente:
- [agents.md](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/agents.md) (TypeScript estricto, sin `any`, nombres en español, KISS, tests en `tests/`).
- [SKILL.md](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/skills/nuevo-endpoint/SKILL.md).
- [modelo-datos-mvp.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/modelo-datos-mvp.md).
- [contrato-rest-pedidos.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/contrato-rest-pedidos.md).
- [estructura-modulo-pedidos.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/estructura-modulo-pedidos.md).

---

## Revisión requerida (Dependencias)

> [!IMPORTANT]
> Al inspeccionar [package.json](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/package.json) y la carpeta `api/` (actualmente vacía), el proyecto solo tiene instalados `typescript`, `eslint`, `typescript-eslint` y `vitest`.
>
> Según `AGENTS.md` y tus restricciones (**"No agregar dependencias sin autorización"**), necesito tu autorización para instalar:
> - Dependencias de producción: `express`, `pg`
> - Dependencias de desarrollo (tipos): `@types/express`, `@types/pg`
>
> *(Si preferís que se instalen en `api/package.json` en lugar del `package.json` raíz, indicámelo antes de ejecutar `npm install`.)*

---

## Cambios propuestos (solo `POST /pedidos` e infraestructura mínima)

### Infraestructura base en `api/src/`
- **[NEW]** `api/src/errors/AppError.ts`: clase `AppError` con `statusCode`, `codigo`, `message` y `detalles?: DetalleError[]`.
- **[NEW]** `api/src/middlewares/errorHandler.ts`: middleware global de Express que formatea `AppError`, errores de sintaxis JSON (`400`) y errores no controlados (`500`) al formato uniforme `{ error: { codigo, mensaje, detalles? } }`.
- **[NEW]** `api/src/config/db.ts`: configuración del `Pool` de `pg` (usando `process.env.DATABASE_URL` sin modificar `.env`) y función `ejecutarEnTransaccion<T>(callback)` con `BEGIN` / `COMMIT` / `ROLLBACK` automático.
- **[NEW]** `api/src/app.ts`: instancia de Express con `express.json()`, montaje de `pedidosRouter` en `/pedidos` y `errorHandler` al final.

### Módulo de pedidos (`POST /pedidos`)
- **[NEW]** `api/src/services/types/pedidos.types.ts`: tipos estrictos (`EstadoPedido`, `CrearPedidoInput`, `ItemPedidoInput`, `ItemPedidoCreado`, `PedidoCreado`, `DetalleError`, `ClienteDb`).
- **[NEW]** `api/src/services/validations/pedidos.validation.ts`: `validarCrearPedido(body: unknown): CrearPedidoInput`. Valida `cooperativa_id` (entero > 0), `cliente_id` (entero > 0), `items` (array no vacío, sin `producto_id` duplicados, `cantidad` entero > 0, `descuento` opcional número entre `0` y `1` con default `0`).
- **[NEW]** `api/src/services/pedidos.service.ts`: `crearPedido(input: CrearPedidoInput, db?: Executor): Promise<PedidoCreado>`:
  1. Inicia transacción (`BEGIN`).
  2. Verifica que la cooperativa exista (`404`) y esté `activa = true` (`409`).
  3. Verifica que el cliente exista (`404`).
  4. Bloquea las filas de los productos solicitados con `SELECT id, cooperativa_id, nombre, unidad_medida, precio, stock, activo FROM productos WHERE id = ANY($1) FOR UPDATE`.
  5. Comprueba existencia (`404`), `activo = true` (`409`), pertenencia a `cooperativa_id` (`409`) y `stock >= item.cantidad` (`409 Conflict` con `codigo: "STOCK_INSUFICIENTE"` y `detalles`).
  6. Descuenta `stock` de cada producto (`UPDATE productos SET stock = stock - $1 WHERE id = $2`).
  7. Inserta cabecera en `pedidos` (`estado = 'pendiente'`) e ítems en `items_pedido` con `precio_unitario = producto.precio` y `descuento`.
  8. Calcula el `total` redondeado a 2 decimales y confirma (`COMMIT`). Ante cualquier error ejecuta `ROLLBACK`.
- **[NEW]** `api/src/controllers/pedidos.controller.ts`: método `crear(req, res, next)` que valida con `validarCrearPedido`, llama a `crearPedido` y responde `201 Created`.
- **[NEW]** `api/src/routes/pedidos.routes.ts`: `POST /` -> `pedidosController.crear`. *(No se implementan `GET /:id` ni `PATCH /:id/estado` todavía, respetando "No avances a otras funcionalidades".)*

### Pruebas en `api/src/tests/pedidos/`
- **[NEW]** `api/src/tests/pedidos/pedidos.validation.test.ts`: casos válidos, `items` vacío, `cantidad <= 0`, `descuento` fuera de `[0, 1]`, productos duplicados, tipos inválidos.
- **[NEW]** `api/src/tests/pedidos/pedidos.service.test.ts`: creación exitosa con descuento y cálculo de total, cooperativa inexistente (`404`), producto inexistente (`404`), producto de otra cooperativa (`409`), stock insuficiente (`409 Conflict` verificando `ROLLBACK` sin inserción parcial).

---

## Plan de verificación
Una vez aprobadas las dependencias e implementados los archivos:
1. `npm test` (`vitest run`) para validar todas las pruebas de `web/` y `api/src/tests/pedidos/`.
2. `npm run lint` (`eslint . && tsc --noEmit`) para validar tipado estricto y reglas de estilo.
