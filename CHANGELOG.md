# Changelog

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
el proyecto usa [Semantic Versioning](https://semver.org/lang/es/).

## [Unreleased]

## [1.1.0] - 2026-12-07

### Added

- Endpoint `GET /productos`: catálogo paginado de a 20 productos activos por cooperativa, con consultas SQL parametrizadas.
- Endpoint `POST /pedidos`: alta transaccional de pedidos con validación de cooperativa, cliente y productos, descuento de stock y precio histórico por ítem.
- Catálogo y carrito en el frontend con Redux Toolkit, tests con Testing Library y formateo de precios en pesos.
- Suite de integración de `POST /pedidos` con Supertest y SQLite en memoria (201 válido, 400 inválido, 409 sin stock).
- Casos borde de stock en el servicio de pedidos: frontera `cantidad === stock`, exceso por una unidad, stock 0, errores acumulados por ítem y descuento del 100%.
- Cobertura de tests con `@vitest/coverage-v8` y script `npm run check` que encadena lint y tests.
- Script `npm run start:dev` con `tsx watch` y bootstrap del servidor en `api/src/server.ts`.
- Soporte de SQLite local (`USE_SQLITE=true`) con esquema y semilla propios.
- `README.md`, `.env.example` y `docs/openapi.yaml` con la especificación OpenAPI 3.1 de `/productos` y `/pedidos`.
- Pipeline de CI en GitHub Actions para pull requests hacia `main` (`npm ci`, lint y tests) con permisos mínimos.
- Skill `.agents/skills/describir-pr/` para redactar descripciones de PR.

### Changed

- `crearPedido` se divide en helpers (`descontarStock`, `insertarPedido`, `insertarItems`) y `bloquearYValidarProductos` devuelve los ítems validados, sin non-null assertions.
- Los pedidos se limitan a 50 ítems como máximo.
- El servidor deja de anunciar `X-Powered-By`.

### Fixed

- Se corrigieron las vulnerabilidades reportadas por `npm audit` (`cross-spawn` crítica y `minimatch`), quedando en 0.

### Security

- Tope de ítems por pedido para acotar el trabajo de la transacción (OWASP A06:2025 Insecure Design).
- Se deshabilitó la cabecera `X-Powered-By` (OWASP A02:2025 Security Misconfiguration).
- Escaneo de secretos en el árbol de trabajo y en todo el historial de git: sin credenciales versionadas.

[Unreleased]: https://github.com/NataliaCalizaya/feria-andina/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/NataliaCalizaya/feria-andina/releases/tag/v1.1.0
