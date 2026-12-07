# Bitácora M2 · Diseño de la API de pedidos

## Herramienta usada

- **Agente:** Antigravity
- **Modelo:** Gemini 4 Hydrogen (Medium)
- **Skill utilizada:** `nuevo-endpoint`

## Cadena de prompts

### Paso 1 · Modelo de datos

- **Prompt:** Diseño del modelo de datos del MVP en PostgreSQL para cooperativas, productos, pedidos e ítems de pedido, sin escribir SQL ni modificar archivos todavía.
- **Qué revisé:** Las tablas, tipos de datos, claves primarias/foráneas, restricciones de integridad y las 7 decisiones pendientes planteadas por el agente.
- **Qué corregí y por qué:** Se eligió `SERIAL` como PK, se agregaron `unidad_medida` y `activo` en `productos` y `activa` en `cooperativas`, se separaron los datos de contacto en una tabla `contactos` (con `direccion` `NOT NULL`) y se incorporó `clientes`. Además, se decidió guardar `descuento` en `items_pedido`, calcular `total` dinámicamente desde `items_pedido` y validar la consistencia cooperativa–pedido–producto en la API para mantener simplicidad y evitar duplicar datos.

### Paso 2 · Contrato de endpoints

- **Prompt:** Definición del contrato REST para `POST /pedidos`, `GET /pedidos/:id` y `PATCH /pedidos/:id/estado` con tablas, ejemplos JSON, manejo de stock y formato uniforme de errores.
- **Qué revisé:** Códigos HTTP, obligatoriedad de campos, formato uniforme `{ error: { codigo, mensaje, detalles? } }`, transiciones de estado y reglas de stock.
- **Qué corregí y por qué:** No hubo que corregir la estructura; solo se confirmaron 3 definiciones abiertas: `items[].descuento` opcional de `0` a `1`, transiciones aprobadas (`pendiente -> confirmado | cancelado`, `confirmado -> entregado | cancelado`) con restitución de stock al cancelar, y uso de `cliente_id` de un cliente existente.

### Paso 3 · Estructura de Express

- **Prompt:** Diseño de la estructura del módulo de pedidos en Node.js, Express y TypeScript separando `routes/`, `controllers/`, `services/` y `validations/`, respetando `AGENTS.md` y KISS.
- **Qué revisé:** El árbol de archivos propuesto, la separación de responsabilidades y la facilidad para escalar a otros recursos del dominio.
- **Qué corregí y por qué:** Se reemplazó la carpeta por módulo (`pedidos/...`) por carpetas globales por capa (`routes/`, `controllers/`, `services/`, `tests/pedidos/`) para poder sumar futuros recursos como `clientes`, y se ubicaron `validations/` y `types/` dentro de `services/` para mantener el negocio y sus contratos de entrada agrupados.

### Paso 4 · Implementación de POST /pedidos

- **Prompt:** Implementación transaccional de `POST /pedidos` usando la skill `nuevo-endpoint`, verificando cooperativa, cliente, productos, cantidades, stock (`409 Conflict`) y rollback ante errores.
- **Qué revisé:** La autorización previa para instalar `express`, `pg`, `@types/express` y `@types/pg` en la raíz, el uso de `SELECT ... FOR UPDATE`, el manejo de `BEGIN / COMMIT / ROLLBACK` y la ejecución de `npm test` y `npm run lint`.
- **Qué corregí y por qué:** No fue necesario corregir la implementación; cumplió con el modelo, el contrato y la estructura aprobada a la primera.

### Paso 5 · Tests

- **Prompt:** Creación de pruebas automatizadas con Vitest para casos exitosos, errores de validación, inexistencia de entidades, stock insuficiente (`409`), productos duplicados y rollback ante fallo en la operación.
- **Qué revisé:** Los códigos HTTP, la estructura uniforme de respuesta, la persistencia simulada, el descuento de stock y la reversión de la transacción ante errores (`22/22` tests aprobados en 4 archivos y `npm run lint` sin errores).
- **Qué corregí y por qué:** No se requirieron correcciones ni cambios sobre el endpoint para hacer pasar los tests.

## Una decisión que tomó el equipo (y no la IA)

El equipo definió la **arquitectura por capas globales** (`routes/`, `controllers/`, `services/` con `validations/` y `types/` adentro, y subcarpetas por dominio únicamente dentro de `tests/`) en lugar de la estructura por módulo propuesta inicialmente, además de decidir **normalizar `contactos` y `clientes`** y **calcular el `total` del pedido dinámicamente desde `items_pedido`** en vez de persistirlo como columna.

## Qué skill usaría más y por qué

Usaría más la skill **`nuevo-endpoint`** (`skills/nuevo-endpoint/SKILL.md`), porque ordena el flujo completo para incorporar rutas REST nuevas en Feria Andina: obliga a revisar `AGENTS.md`, el modelo de datos y los contratos aprobados antes de programar, prohíbe inventar campos o reglas sin autorización y exige validar respuestas HTTP, errores y pruebas antes de cerrar la tarea.
