# Cadena de prompts · API de pedidos

## Objetivo

Diseñar e implementar el endpoint de creación de pedidos de Feria Andina mediante una cadena de prompts, revisando y aprobando cada resultado antes de continuar.

## Herramienta utilizada

- Agente: Antigravity
- Modelo: Gemini 4 Hydrogen (Medium)
- Skill utilizada: `nuevo-endpoint`

## Paso 1 · Modelo de datos

**Prompt utilizado:**

> /plan 1.modelo de datos
> Estamos diseñando la API de pedidos de Feria Andina.
> Necesito diseñar el modelo de datos del MVP con estas cuatro entidades:
> 1. Cooperativas. 2. Productos. 3. Pedidos. 4. Items de pedido.
> Definí para cada tabla: campos y tipos de datos, clave primaria, claves foráneas, restricciones y campos obligatorios, relaciones y cardinalidades.
> Consideraciones: un pedido puede contener varios productos; los productos deben tener stock disponible; los items deben registrar la cantidad solicitada y el precio correspondiente al momento de realizar el pedido; el modelo debe permitir identificar a qué cooperativa pertenece cada pedido y sus productos.
> Si queres inventar algo o existen decisiones pendientes, señalalas y preguntame asi te autorizo.
> Entregá: 1. Descripción de las cuatro tablas. 2. Diagrama entidad-relación en Mermaid. 3. Restricciones de integridad. 4. Decisiones pendientes. Todavía no escribas código SQL ni modifiques archivos.

**Resultado obtenido:**

Se diseñó el modelo relacional inicial en PostgreSQL con las 4 tablas (`cooperativas`, `productos`, `pedidos`, `items_pedido`), diagrama ER en Mermaid, restricciones de integridad y 7 decisiones pendientes para autorización del usuario.

**Revisión y aprobación:**

El usuario revisó las decisiones pendientes y ajustó el modelo:
- Confirmó `SERIAL` como PK y los 4 estados de pedido (`pendiente`, `confirmado`, `cancelado`, `entregado`).
- Pidió agregar `unidad_medida` y `activo` en `productos`, y `activa` en `cooperativas`.
- Pidió separar los datos de contacto en una tabla `contactos` (con `direccion` `NOT NULL`, `email` y `telefono` opcionales) y agregar la tabla `clientes` (`id`, `nombre`, `contacto_id`).
- Confirmó guardar `descuento` en `items_pedido` y calcular `total` dinámicamente desde `items_pedido` (sin persistir columna `total` en `pedidos`).
- Indicó validar la consistencia cooperativa–pedido–producto en la lógica transaccional de la API.

**Estado:** Corregido y aprobado

## Paso 2 · Contrato de endpoints

**Prompt utilizado:**

> /plan Tomando como base el modelo de datos aprobado para Feria Andina, diseñá el 2. contrato REST de la API de pedidos.
> Necesitamos definir estas operaciones: 1. Crear un pedido: POST /pedidos. 2. Consultar un pedido por ID: GET /pedidos/:id. 3. Cambiar el estado de un pedido: PATCH /pedidos/:id/estado.
> Para cada endpoint especificá: método HTTP y ruta, parámetros de URL, body de entrada con ejemplo JSON, campos obligatorios y opcionales, respuesta exitosa con código HTTP y ejemplo JSON, posibles errores y sus códigos HTTP, reglas de negocio aplicables.
> Consideraciones: respetar el modelo de datos aprobado; contemplar disponibilidad de stock; no permitir solicitar más unidades que las disponibles; definir estado sin inventar estados no aprobados; errores en formato JSON uniforme. No escribas código todavía. Presentá los tres endpoints en tablas y agregá ejemplos de solicitudes y respuestas.

**Resultado obtenido:**

Se entregó el contrato REST completo para `POST /pedidos` (`201 Created`), `GET /pedidos/:id` (`200 OK`) y `PATCH /pedidos/:id/estado` (`200 OK`), con formato uniforme de errores `{ error: { codigo, mensaje, detalles? } }`, tablas comparativas, ejemplos JSON y 3 decisiones pendientes.

**Revisión y aprobación:**

El usuario confirmó las 3 decisiones sin cambios estructurales adicionales:
- `items[].descuento` opcional de `0` a `1`.
- Transiciones aprobadas (`pendiente -> confirmado | cancelado`, `confirmado -> entregado | cancelado`) con restitución de stock al cancelar.
- En `POST /pedidos` se recibe `cliente_id` de un cliente existente.

**Estado:** Aprobado

## Paso 3 · Estructura de Express

**Prompt utilizado:**

> /plan A partir del modelo de datos y del contrato HTTP aprobados para Feria Andina, diseñá la 3. estructura del módulo de pedidos utilizando Node.js, Express y TypeScript.
> La arquitectura debe separar las siguientes responsabilidades: routes/, controllers/, services/, validations/.
> Necesito que: 1. Propongas el árbol de carpetas y archivos. 2. Expliques la responsabilidad de cada archivo. 3. Describas el recorrido de una solicitud desde la ruta hasta la base de datos. 4. Indiques dónde se comprueba el stock. 5. Expliques dónde se manejan las excepciones y errores HTTP. 6. Indiques cómo se relacionan los componentes con el contrato aprobado.
> Respetá AGENTS.md y las convenciones existentes del repositorio. Aplicá KISS: evitá capas o abstracciones innecesarias. No modifiques archivos ni escribas la implementación todavía.

**Resultado obtenido:**

Se propuso inicialmente una carpeta modular `api/src/pedidos/` con subcapas internas, junto con `config/db.ts`, `errors/AppError.ts`, `middlewares/errorHandler.ts` y `app.ts`.

**Revisión y aprobación:**

El usuario corrigió la organización de carpetas en dos iteraciones rápidas:
1. Solicitó carpetas globales por capa (`routes/`, `controllers/`, `services/`, `tests/pedidos/`) para escalar fácilmente a otros recursos (como `clientes`), manteniendo subcarpetas solo dentro de `tests/`.
2. Pidió ubicar `validations/` y `types/` dentro de `services/` (`services/validations/` y `services/types/`).

**Estado:** Corregido y aprobado

## Paso 4 · Implementación de POST /pedidos

**Prompt utilizado:**

> /plan Ahora vamos a implementar POST /pedidos en Feria Andina.
> Antes de comenzar: 1. Leé AGENTS.md. 2. Leé la skill `.agents/skills/nuevo-endpoint/SKILL.md`. 3. Revisá el modelo de datos, el contrato de endpoints y la estructura Express que aprobamos. 4. Inspeccioná el código existente de api/ para respetar su arquitectura y convenciones.
> Tarea: Implementá POST /pedidos siguiendo estrictamente el contrato aprobado.
> Requisitos: validar los datos recibidos; verificar que la cooperativa exista; verificar que los productos solicitados existan; comprobar que las cantidades sean válidas; verificar que exista stock suficiente para cada producto; si no hay stock suficiente, responder con HTTP 409 Conflict; crear el pedido y sus items respetando el modelo aprobado; evitar que se registre un pedido incompleto si falla alguna operación.
> La operación debe ser transaccional: la creación del pedido, sus items y la actualización del stock deben confirmarse conjuntamente o revertirse ante un error. Respetá la estructura aprobada de rutas, controladores, servicios y validaciones.

**Skill utilizada:**

`nuevo-endpoint`

**Resultado obtenido:**

Tras recibir autorización explícita del usuario para instalar `express`, `pg`, `@types/express` y `@types/pg` en la raíz, se crearon:
- `api/src/config/db.ts`, `api/src/errors/AppError.ts`, `api/src/middlewares/errorHandler.ts`, `api/src/app.ts`
- `api/src/services/types/pedidos.types.ts`, `api/src/services/validations/pedidos.validation.ts`, `api/src/services/pedidos.service.ts`
- `api/src/controllers/pedidos.controller.ts`, `api/src/routes/pedidos.routes.ts`
- `api/src/tests/pedidos/pedidos.validation.test.ts`, `api/src/tests/pedidos/pedidos.service.test.ts`
- Se actualizó `tsconfig.json` para incluir `api/**/*.ts`.

**Revisión y aprobación:**

Respeta el modelo de datos, el contrato HTTP (`201`, `400`, `404`, `409`, `422`, `500`), el bloqueo de filas (`SELECT ... FOR UPDATE`), la validación de stock y la transaccionalidad (`BEGIN / COMMIT / ROLLBACK`). `npm test` (13/13) y `npm run lint` aprobaron sin errores.

**Estado:** Aprobado

## Paso 5 · Tests

**Prompt utilizado:**

> Necesito implementar pruebas automatizadas para POST /pedidos de Feria Andina.
> Creá tests que cubran como mínimo:
> CASOS EXITOSOS: crear un pedido con un producto y stock suficiente; crear un pedido con varios productos y stock suficiente.
> CASOS DE ERROR: body incompleto o inválido; cooperativa inexistente; producto inexistente; cantidad igual a cero o negativa; stock insuficiente (HTTP 409); pedido con productos duplicados; error durante la operación (comprobar que no quede un pedido parcial ni se descuente stock incorrectamente).
> Para cada test verificá: código HTTP, estructura de la respuesta, datos persistidos cuando corresponda, estado del stock después de la operación y reversión de transacción ante error.

**Resultado obtenido:**

Se creó `api/src/tests/pedidos/pedidos.routes.test.ts` con 9 pruebas de integración HTTP sobre `app` (Express) y ejecutor transaccional simulado en memoria.
Total de la suite al ejecutar `npm test`: **4 archivos, 22 pruebas aprobadas, 0 fallidas**, y `npm run lint` aprobado sin errores.

**Revisión y aprobación:**

Cubre los 2 casos exitosos, los 7 escenarios de error/borde requeridos, la verificación de estado del stock y el rollback ante fallos en medio de la transacción.

**Estado:** Aprobado

## Reflexión final

### ¿Qué paso funcionó a la primera?

El **Paso 2 (Contrato de endpoints)**, el **Paso 4 (Implementación de `POST /pedidos`)** y el **Paso 5 (Tests)** funcionaron a la primera sin requerir retrabajo de código, ya que se apoyaron en definiciones previas ya validadas.

### ¿Qué paso hubo que corregir y por qué?

- **Paso 1 (Modelo de datos):** se corrigió para separar los datos de contacto en `contactos`, agregar `clientes`, sumar `unidad_medida`/`activo`/`activa`, incluir `descuento` en `items_pedido` y calcular `total` dinámicamente.
- **Paso 3 (Estructura de Express):** se reorganizó para pasar de carpetas por módulo (`pedidos/...`) a carpetas globales por capa (`routes/`, `controllers/`, `services/`), ubicando `validations/` y `types/` dentro de `services/` y subcarpetas solo en `tests/`.

### ¿Qué aprendimos sobre el encadenamiento de prompts?

Separar diseño de datos, contrato HTTP, arquitectura e implementación en pasos aprobados evita reescribir código cuando cambian decisiones de negocio o preferencias de estructura. Preguntar explícitamente las decisiones pendientes y respetar las restricciones del repositorio (como solicitar permiso antes de instalar dependencias) mantuvo el desarrollo ordenado, predecible y alineado con `AGENTS.md`.
