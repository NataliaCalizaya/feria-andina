# Bitácora M4 · Calidad antes del deploy

## Tests

- **Regla elegida:** no se puede confirmar un pedido si la cantidad solicitada supera el stock disponible del producto (`stock < cantidad`); si hay stock suficiente, se descuenta dentro de la misma transacción. La frontera `cantidad === stock` sí se acepta y deja el stock en `0`.
- **Casos borde de la IA (✅ validados / ❌ descartados):**
  - ✅ `cantidad === stock` (frontera exacta) → pedido creado y stock en `0`.
  - ✅ `cantidad === stock + 1` → 409 `STOCK_INSUFICIENTE` con detalle del ítem.
  - ✅ `stock = 0` con `cantidad = 1` → 409.
  - ✅ Varios ítems sin stock → se acumula un detalle por ítem con su índice (`items[0]`, `items[1]`).
  - ✅ Producto inactivo → 409 `PRODUCTO_INACTIVO`; cooperativa inactiva → 409 `COOPERATIVA_INACTIVA`; cliente inexistente → 404.
  - ✅ `descuento = 1` (frontera) → subtotal y total en `0` con el stock descontado igual.
  - ✅ Tope de 50 ítems: exactamente 50 se acepta, 51 se rechaza con 422.
  - ❌ `cantidad` 0/negativa/`NaN` a nivel servicio: la validación HTTP ya las rechaza con 422; no son alcanzables por endpoint y el servicio no es defensivo.
  - ❌ Stock decimal o nulo: el esquema lo restringe con `INTEGER NOT NULL CHECK (stock >= 0)`.
  - ❌ Productos duplicados a nivel servicio: la validación HTTP los bloquea; el hueco queda documentado abajo.
  - ❌ Concurrencia real sobre la última unidad: el adaptador SQLite elimina `FOR UPDATE`; requiere PostgreSQL.
  - ❌ Cancelación que devuelva stock: el flujo no existe todavía.
  - ❌ Rama `creado_en instanceof Date`: requiere PostgreSQL real.
- **Qué mostró la cobertura:** `pedidos.service.ts` quedó en **100% de líneas/funciones y 94.73% de ramas** (solo falta la rama `Date` de `creado_en`). Global: **91.39% líneas y 84.52% ramas**. Sin cubrir: caminos PostgreSQL de `db.ts`, la rama de JSON inválido en `errorHandler`, algunas ramas de las validaciones y del catálogo web.

## Refactors

| Smell | Archivo | Commit |
|---|---|---|
| Función larga con múltiples responsabilidades en `crearPedido` | `api/src/services/pedidos.service.ts` | `9118fa6` |
| `throw` dentro de `forEach` y non-null assertion en `productosPorId.get(...)!` | `api/src/services/pedidos.service.ts` | `87ad628` |

Smells revisados y diferidos por KISS: duplicación entre `verificarCooperativaActiva` y `verificarClienteExistente`, normalización inline de `creado_en` e interfaz ancha de `bloquearYValidarProductos`.

## Code review (PR: sin PR, revisión local en la rama `modulo-4`)

| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| Función larga con múltiples responsabilidades en `crearPedido` | Aplicado | `9118fa6` la parte en `descontarStock`, `insertarPedido` e `insertarItems` |
| `throw` dentro de `forEach` en la validación | Aplicado | `87ad628` usa `for...of` explícito |
| Non-null assertion `productosPorId.get(...)!` | Aplicado | `87ad628` devuelve `ItemValidado[]` y elimina el `!` |
| Duplicación en las verificaciones previas | Diferido | Dos usos; extraer ahora sumaría indirección sin beneficio claro |
| Normalización inline de `creado_en` | Diferido | Una sola ocurrencia; un helper sería prematuro |
| Magic strings y números (`'pendiente'`, `100`, `2`) | Descartado | El estado vive en el SQL y las constantes no aportan claridad hoy |
| Acumulación mutable del total | Descartado | El loop con subtotal por ítem es más legible que un `reduce` |
| Interfaz ancha de `bloquearYValidarProductos` | Diferido | Sin impacto práctico en este tamaño |
| Interfaces `*Fila extends Record<string, unknown>` | Descartado | Están condicionadas por el genérico de `ClienteDb` |

- **Mi observación:** la validación HTTP bloquea productos duplicados, pero `crearPedido` no acumula cantidades por producto: un llamado directo al servicio con el mismo producto dos veces podría dejar stock negativo en PostgreSQL (en SQLite lo frena el `CHECK`). Es un hueco latente si otro consumidor reutiliza el servicio.

## Seguridad

- **npm audit:** 2 vulnerabilidades iniciales (`cross-spawn`, crítica, inyección de comandos en Windows; `minimatch`, baja) → **0 vulnerabilidades** tras `npm audit fix`.
- **Escaneo de secretos:** árbol de trabajo e historial completo de git revisados; sin `.env`, claves, tokens ni connection strings. La SQLite versionada solo contiene la semilla.
- **Vulnerabilidad corregida:** `items` sin tope permitía disparar miles de `UPDATE`/`INSERT` en una sola transacción (**OWASP A06:2025 Insecure Design**); además se dejó de exponer `X-Powered-By` (**OWASP A02:2025 Security Misconfiguration**).
- **Test que lo demuestra:** `api/src/tests/pedidos/pedidos.validation.test.ts` → «lanza 422 cuando se supera el máximo de ítems por pedido» (fallaba antes: 51 ítems eran aceptados) y `api/src/tests/pedidos/pedidos.integration.test.ts` → «no expone la cabecera X-Powered-By» (fallaba antes: `expected 'Express' to be undefined`).

Estado final: **56 tests en 11 archivos en verde**, `npm run lint` limpio y `npm audit` en 0.
