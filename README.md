# Feria Andina

API y frontend del MVP de **Feria Andina**: catálogo de productos por cooperativa y creación de pedidos con control de stock transaccional.

## Stack

- **Frontend:** React 19 + TypeScript + Redux Toolkit
- **Backend:** Node.js + Express 5 + TypeScript
- **Base de datos:** PostgreSQL (principal) o SQLite local (`node:sqlite`) para desarrollo y tests
- **Testing:** Vitest + Testing Library + Supertest

## Requisitos

- **Node.js 24 o superior** (obligatorio: se usa el módulo nativo `node:sqlite`, disponible desde Node 22.5 y estable como experimental en Node 24).
- npm 10 o superior.
- Opcional: una instancia de PostgreSQL si no se usa el modo SQLite.

## Instalación

```bash
npm install
```

## Variables de entorno

El proyecto **no carga archivos `.env` automáticamente**: las variables se leen
de `process.env`, así que hay que exportarlas en la terminal (o definirlas en el
entorno del proceso). `.env.example` es una referencia de los valores esperados.

```bash
# Bash
export USE_SQLITE=true

# PowerShell
$env:USE_SQLITE="true"
```

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `DATABASE_URL` | Solo con PostgreSQL | Cadena de conexión, por ejemplo `postgresql://usuario:clave@localhost:5432/feria_andina`. Se usa cuando `USE_SQLITE` no es `true`. |
| `USE_SQLITE` | No | `true` para usar SQLite local en lugar de PostgreSQL. |
| `SQLITE_PATH` | No | Ruta del archivo SQLite. Por defecto `api/data/feria-andina.sqlite`. Se crea con el esquema y la semilla si no existe. Usar `:memory:` para una base efímera. |

Sin `DATABASE_URL` y sin `USE_SQLITE=true`, las consultas intentan conectarse a PostgreSQL con la configuración por defecto de `pg` y fallan.

> El repositorio no versiona archivos `.env` reales; solo se versiona `.env.example` como referencia.

## Scripts disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run start:dev` | Levanta la API con recarga automática (`tsx watch`). Requiere `USE_SQLITE=true` o `DATABASE_URL`. |
| `npm test` | Ejecuta toda la suite de tests con Vitest. |
| `npm run lint` | Ejecuta ESLint y la verificación de tipos (`tsc --noEmit`). |
| `npm run check` | Encadena lint + tests (usado en CI y como verificación previa a un commit). |
| `npx vitest run --coverage` | Ejecuta los tests con reporte de cobertura (proveedor `@vitest/coverage-v8`). |

El servidor escucha en `http://localhost:3000` por defecto; el puerto se puede
cambiar con la variable `PORT`.

```bash
# Bash: API con SQLite local
USE_SQLITE=true npm run start:dev

# PowerShell
$env:USE_SQLITE="true"; npm run start:dev
```

## Estructura del proyecto

```
feria-andina/
├── api/
│   ├── data/                     # Base SQLite local (generada, con semilla)
│   └── src/
│       ├── app.ts                # Aplicación Express (rutas + manejador de errores)
│       ├── server.ts             # Arranque HTTP (npm run start:dev)
│       ├── config/
│       │   ├── db.ts             # Pool PostgreSQL y transacciones (PostgreSQL/SQLite)
│       │   └── sqlite.ts         # Adaptador node:sqlite (traduce $n a ? y FOR UPDATE)
│       ├── controllers/          # Controladores HTTP
│       ├── db/                   # schema.sqlite.sql y seed.sqlite.sql
│       ├── errors/               # AppError (error de dominio mapeado a HTTP)
│       ├── middlewares/          # errorHandler uniforme
│       ├── routes/               # Routers de Express por recurso
│       ├── services/             # Lógica de negocio
│       │   ├── types/            # Tipos e interfaces de cada dominio
│       │   └── validations/      # Validación de entrada HTTP
│       └── tests/                # Tests unitarios y de integración
├── docs/                         # Contratos REST, modelo de datos y bitácoras
├── web/src/                      # Frontend React (catálogo, carrito, store)
├── eslint.config.mjs
├── tsconfig.json
└── package.json
```

## Endpoints

### `GET /productos`

Lista los productos activos de una cooperativa, paginados de a 20.

| Query param | Obligatorio | Descripción |
| :--- | :--- | :--- |
| `cooperativaId` | Sí | Entero positivo. |
| `pagina` | No | Entero positivo, por defecto `1`. |

Respuesta `200 OK`:

```json
{
  "productos": [
    { "id": 10, "nombre": "Quinoa orgánica", "unidad_medida": "kg", "precio": 10.01, "stock": 5 }
  ],
  "pagina": 1,
  "porPagina": 20
}
```

### `POST /pedidos`

Crea un pedido, valida stock y descuenta las cantidades dentro de una transacción.

```json
{
  "cooperativaId": 1,
  "cliente_id": 4,
  "items": [
    { "producto_id": 10, "cantidad": 3, "descuento": 0.1 }
  ]
}
```

Respuesta `201 Created` con `id`, `estado: "pendiente"`, `items` (precio histórico y subtotal) y `total` redondeado a 2 decimales.

Reglas principales:

- La cantidad solicitada no puede superar el stock disponible; si se supera, responde `409 STOCK_INSUFICIENTE` y no descuenta nada.
- `cantidad` debe ser un entero mayor a 0; `descuento` es opcional entre `0` y `1`.
- Máximo **50 ítems** por pedido y sin productos repetidos.
- La cooperativa debe estar activa y los productos deben estar activos y pertenecer a esa cooperativa.

### Formato uniforme de errores

```json
{
  "error": {
    "codigo": "STOCK_INSUFICIENTE",
    "mensaje": "No hay stock suficiente para completar el pedido.",
    "detalles": [{ "campo": "items[0].cantidad", "mensaje": "Producto 10: solicitado 6, disponible 5." }]
  }
}
```

Códigos usados: `DATOS_INVALIDOS` (400), `PRODUCTO_NO_ENCONTRADO` / `CLIENTE_NO_ENCONTRADO` / `COOPERATIVA_NO_ENCONTRADA` (404), `STOCK_INSUFICIENTE` / `PRODUCTO_INACTIVO` / `COOPERATIVA_INACTIVA` / `PRODUCTO_OTRA_COOPERATIVA` (409), `VALIDACION_FALLIDA` (422), `JSON_INVALIDO` (400) y `ERROR_INTERNO` (500).

La especificación completa está en [`docs/openapi.yaml`](docs/openapi.yaml) y los contratos detallados en `docs/contrato-rest-productos.md` y `docs/contrato-rest-pedidos.md`.

## Base de datos

### Modo SQLite (recomendado para desarrollo y tests)

```bash
# PowerShell
$env:USE_SQLITE="true"; npm test

# Bash
USE_SQLITE=true npm test
```

Al inicializarse se aplican `api/src/db/schema.sqlite.sql` y `api/src/db/seed.sqlite.sql`. Datos de la semilla: cooperativa `1` (activa), cliente `4`, productos `10`, `12`, `15` (sin stock) y `16` (inactivo).

### PostgreSQL

Crear la base, definir `DATABASE_URL` y ejecutar las consultas de `api/src/db/schema.sqlite.sql` adaptadas a PostgreSQL. El bloqueo de filas (`SELECT ... FOR UPDATE`) solo tiene efecto en PostgreSQL.

## Tests

```bash
npm test        # suite completa
npm run lint    # estilo + tipos
npm run check   # lint + tests (igual que CI)
```

La suite cubre:

- Validaciones de entrada de productos y pedidos.
- Servicio `crearPedido` con dobles de prueba (stock, rollback, estados).
- Integración HTTP de `POST /pedidos` con Supertest y SQLite en memoria.
- Esquema SQLite, catálogo frontend y carrito.

## Documentación adicional

- `docs/openapi.yaml`: especificación OpenAPI 3.1 de `GET /productos` y `POST /pedidos`.
- `docs/modelo-datos-mvp.md`: modelo de datos.
- `docs/contrato-rest-pedidos.md` y `docs/contrato-rest-productos.md`: contratos REST.
- `docs/bitacora-m2.md`, `docs/bitacora-m3.md`, `docs/bitacora-m4.md`: bitácoras de los módulos.
- `CHANGELOG.md`: historial de cambios (Keep a Changelog + SemVer).
- `.github/workflows/ci.yml`: pipeline de CI para pull requests hacia `main`.
- `.agents/skills/describir-pr/`: skill para redactar descripciones de PR.
