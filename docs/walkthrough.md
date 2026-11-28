# Walkthrough: Implementación de `POST /pedidos`

## Cambios realizados
- Dependencias instaladas en la raíz con autorización: `express`, `pg`, `@types/express`, `@types/pg`.
- `tsconfig.json` actualizado para incluir `api/**/*.ts`.
- Infraestructura base de API:
  - `api/src/config/db.ts`
  - `api/src/errors/AppError.ts`
  - `api/src/middlewares/errorHandler.ts`
  - `api/src/app.ts`
- Módulo de pedidos (`POST /pedidos`):
  - `api/src/services/types/pedidos.types.ts`
  - `api/src/services/validations/pedidos.validation.ts`
  - `api/src/services/pedidos.service.ts`
  - `api/src/controllers/pedidos.controller.ts`
  - `api/src/routes/pedidos.routes.ts`
- Pruebas en `api/src/tests/pedidos/`:
  - `api/src/tests/pedidos/pedidos.validation.test.ts` (5 tests)
  - `api/src/tests/pedidos/pedidos.service.test.ts` (5 tests)

## Validación ejecutada
- `npm test` (`vitest run`): 3 archivos, 13 tests aprobados (`calcularTotal.test.ts`: 3, `pedidos.validation.test.ts`: 5, `pedidos.service.test.ts`: 5).
- `npm run lint` (`eslint . && tsc --noEmit`): 0 errores.
