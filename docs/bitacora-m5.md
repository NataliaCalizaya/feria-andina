# Bitácora M5 · Feria Andina se verifica sola

## README

- **Qué falló al seguirlo en limpio:** lo cloné en una carpeta vacía y seguí los pasos al pie de la letra.
  - El README original proponía `cp .env.example .env`, pero **el proyecto no carga archivos `.env`**: las variables se leen de `process.env`. Un usuario habría editado el `.env` sin efecto.
  - Tampoco existía `.env.example`, así que ese paso no se podía ejecutar.
  - No había script de arranque de la API (`dev`/`start`), por lo que el README no podía explicar cómo levantar el servidor.
  - Lo que sí funcionó en limpio: `npm install` (329 paquetes), `npm test` (56 tests en 11 archivos), `npm run lint` (ESLint + `tsc --noEmit`) y `npx vitest run --coverage` (91.15% de líneas).
- **Qué corregí:**
  - Creé `.env.example` con `DATABASE_URL`, `USE_SQLITE` y `SQLITE_PATH`, y lo dejé como referencia, no como archivo cargado automáticamente.
  - Reescribí la sección de variables de entorno para indicar que se exportan en la terminal (ejemplos Bash y PowerShell).
  - Documenté la limitación del arranque y, en el Paso 4, la resolví con `api/src/server.ts` y `npm run start:dev`; el README se actualizó con ese script, el puerto (`PORT`, 3000 por defecto) y el comando `check`.

## OpenAPI

- **Diferencias que encontró la comparación:**
  - Validé `docs/openapi.yaml` como YAML (parsea sin errores) y comparé los `paths` contra `api/src/routes/`: declara exactamente `GET /productos` y `POST /pedidos`, que son las dos rutas implementadas.
  - `docs/contrato-rest-pedidos.md` describe además `GET /pedidos/:id` y `PATCH /pedidos/:id/estado`, que **no están implementados**. No los incluí en el OpenAPI para no documentar endpoints inexistentes.
  - Ajusté el contrato a la realidad del código: paginación fija de 20 en `GET /productos`, máximo de 50 ítems por pedido (422), códigos de error reales (`DATOS_INVALIDOS`, `JSON_INVALIDO`, `PRODUCTO_NO_ENCONTRADO`, `STOCK_INSUFICIENTE`, `PRODUCTO_INACTIVO`, `COOPERATIVA_INACTIVA`, `PRODUCTO_OTRA_COOPERATIVA`, `VALIDACION_FALLIDA`, `ERROR_INTERNO`) y el esquema de error uniforme con `detalles` opcional.
  - La comparación no encontró rutas implementadas sin documentar.

## PR y versión

- **PR:** https://github.com/NataliaCalizaya/feria-andina/pull/2 (el PR #1, https://github.com/NataliaCalizaya/feria-andina/pull/1, quedó mergeado antes y se trajeron sus cambios a la rama).
- **Versión nueva y por qué (SemVer):** `1.1.0`. Es un incremento **minor** porque agrega funcionalidad (script `start:dev`, servidor HTTP, `check`, pipeline de CI, CHANGELOG, skill, README y OpenAPI) sin cambiar ni romper el contrato existente. No corresponde `major` porque los endpoints y sus contratos se mantienen compatibles; tampoco `patch` porque hay features nuevas. `package.json` pasó de `1.0.0` a `1.1.0` para que versión y changelog coincidan.

## Pipeline

- **Corrida en rojo:** https://github.com/NataliaCalizaya/feria-andina/actions/runs/47766315893
  - **Qué test rompí:** en `api/src/tests/pedidos/pedidos.service.test.ts`, el caso «acepta la cantidad exacta al stock disponible y deja el stock en cero»; cambié `expect(resultado.total).toBe(50.05)` por `99.99`. La corrida falló en la línea 296 con `expected 99.99, received 50.05`, sin tocar la lógica del servicio.
- **Corrida en verde:** https://github.com/NataliaCalizaya/feria-andina/actions/runs/47766407545 (mismo test restaurado a `50.05`).
- Corrida baseline del workflow: https://github.com/NataliaCalizaya/feria-andina/actions/runs/47766192179
- **Incidente real:** la primera corrida del workflow (https://github.com/NataliaCalizaya/feria-andina/actions/runs/47766093825) falló al resolver `actions/checkout` por un SHA mal tipeado. Lo verifiqué con `git ls-remote` contra el repositorio oficial y corregí a `3d3c42e5aac5ba805825da76410c181273ba90b1` (tag `v7.0.1`); `actions/setup-node` quedó fijado en `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (`v7.2.0`).

## Automatizaciones

| Tarea | Script o IA | Por qué |
|---|---|---|
| Verificación previa a commit/PR | `npm run check` (`lint` + `test`) | Un solo comando reproducible con lo que corre CI; evita pushear rojo. |
| Levantar la API en desarrollo | `npm run start:dev` (`tsx watch api/src/server.ts`) | No había forma de arrancar el servidor; `tsx` evita un paso de build (el proyecto usa `noEmit`). |
| Redactar descripciones de PR | Skill `.agents/skills/describir-pr/SKILL.md` | Ordena qué cambia/por qué/cómo probarlo/riesgos y prohíbe inventar el porqué y usar comandos que no existan en `package.json`. |

- **Lo que decidí no automatizar:**
  - **Cobertura en CI:** se mantiene local (`npx vitest run --coverage`) para no alargar la corrida ni fijar umbrales todavía; primero conviene estabilizar el número.
  - **`db:reset`:** borrar `api/data/feria-andina.sqlite` es destructivo y el modo SQLite ya se regenera solo con el esquema y la semilla; un script de reseteo invita a perder datos locales.
  - **Protección de rama `main`:** es una regla de GitHub, no del repo; hay que activarla en la configuración del remoto.
  - **Release y bump automáticos:** el versionado se hace a mano para este tamaño de proyecto (KISS); automatizarlo agrega dependencias y convenciones que todavía no hacen falta.
  - **Publicación del CHANGELOG como release:** requiere decidir política de tags que el equipo aún no definió.
