# Plan: Contrato REST — API de pedidos de Feria Andina (MVP)

## Objetivo
Definir el contrato REST del MVP para la API de pedidos de Feria Andina, respetando el modelo de datos aprobado en [modelo-datos-mvp.md](file:///C:/Users/natal/.gemini/antigravity/brain/65fd9e03-b799-4e57-92e5-6fc44add2e47/modelo-datos-mvp.md), sin escribir código todavía.

---

## Representación del estado del pedido y formato uniforme de errores

### Estados permitidos (`pedidos.estado`)
Únicamente se utilizan los cuatro estados aprobados en el modelo de datos:
- `pendiente` (estado inicial por defecto al crear un pedido)
- `confirmado`
- `cancelado`
- `entregado`

### Formato uniforme de error (JSON)
Todas las respuestas `4xx` y `5xx` devuelven la misma estructura JSON:

```json
{
  "error": {
    "codigo": "CODIGO_DE_ERROR",
    "mensaje": "Descripción legible del error.",
    "detalles": [
      {
        "campo": "nombre_del_campo",
        "mensaje": "Detalle específico de la validación."
      }
    ]
  }
}
```
> El arreglo `detalles` es opcional y se incluye cuando el error corresponde a validaciones de campos específicos.

---

## Resumen comparativo de endpoints

| Operación | Método y Ruta | Parámetros URL | Body requerido | Respuesta exitosa | Errores principales |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Crear pedido | `POST /pedidos` | — | `cooperativa_id`, `cliente_id`, `items[]` | `201 Created` | `400`, `404`, `409`, `422`, `500` |
| Consultar pedido | `GET /pedidos/:id` | `id` (entero > 0) | — | `200 OK` | `400`, `404`, `500` |
| Cambiar estado | `PATCH /pedidos/:id/estado` | `id` (entero > 0) | `estado` | `200 OK` | `400`, `404`, `409`, `422`, `500` |

---

## 1. Crear un pedido (`POST /pedidos`)

### Especificación

| Aspecto | Definición |
| :--- | :--- |
| **Método HTTP y ruta** | `POST /pedidos` |
| **Parámetros de URL** | Ninguno. |
| **Campos obligatorios (Body)** | `cooperativa_id` (`number`, entero > 0), `cliente_id` (`number`, entero > 0), `items` (`array` no vacío de objetos con `producto_id` entero > 0 y `cantidad` entero > 0). |
| **Campos opcionales (Body)** | `items[].descuento` (`number`, decimal entre `0` y `1`; por defecto `0`). |
| **Respuesta exitosa** | `201 Created` — Devuelve el pedido creado con `estado: "pendiente"`, sus `items` (con `precio_unitario` tomado del producto y `descuento`) y `total` calculado a 2 decimales. |
| **Posibles errores** | `400 Bad Request` (JSON malformado o tipos inválidos), `404 Not Found` (cooperativa, cliente o algún producto inexistente), `409 Conflict` (stock insuficiente, cooperativa inactiva, producto inactivo o producto de otra cooperativa), `422 Unprocessable Entity` (`items` vacío, `cantidad <= 0`, `descuento` fuera de `[0, 1]`, productos duplicados en `items`), `500 Internal Server Error`. |

### Reglas de negocio aplicables
1. **Validación de entidades activas:** La cooperativa debe existir y tener `activa = true`. El cliente debe existir. Cada producto debe existir y tener `activo = true`.
2. **Consistencia cooperativa–pedido–producto:** Todos los productos de `items` deben pertenecer a `cooperativa_id` (validado en la transacción de la API).
3. **Control de stock y transaccionalidad:** Dentro de una transacción de PostgreSQL con bloqueo de filas (`SELECT ... FOR UPDATE` sobre `productos`), se verifica que `producto.stock >= item.cantidad`. No se permite solicitar más unidades que las disponibles. Si algún ítem no tiene stock suficiente, se revierte toda la operación y se responde `409 Conflict`.
4. **Descuento de stock:** Al crearse el pedido, se descuenta `item.cantidad` del `stock` de cada producto.
5. **Snapshot de precio y cálculo de total:** `items_pedido.precio_unitario` se toma desde `productos.precio` en el servidor (nunca se confía en un precio enviado por el cliente). `estado` se inicializa en `"pendiente"`. El `total` devuelto se calcula como $\sum (\text{precio\_unitario} \times \text{cantidad} \times (1 - \text{descuento}))$ redondeado a 2 decimales.
6. **Unicidad de producto por pedido:** No se permiten ítems repetidos con el mismo `producto_id` en el mismo pedido (`UNIQUE (pedido_id, producto_id)`).

### Ejemplo de solicitud
```json
POST /pedidos
Content-Type: application/json

{
  "cooperativa_id": 1,
  "cliente_id": 4,
  "items": [
    {
      "producto_id": 10,
      "cantidad": 3,
      "descuento": 0.1
    },
    {
      "producto_id": 12,
      "cantidad": 2
    }
  ]
}
```

### Ejemplo de respuesta exitosa (`201 Created`)
```json
{
  "id": 25,
  "cooperativa_id": 1,
  "cliente_id": 4,
  "estado": "pendiente",
  "creado_en": "2026-11-28T01:45:00.000Z",
  "items": [
    {
      "id": 41,
      "producto_id": 10,
      "nombre": "Quinoa orgánica",
      "unidad_medida": "kg",
      "cantidad": 3,
      "precio_unitario": 10.01,
      "descuento": 0.1,
      "subtotal": 27.03
    },
    {
      "id": 42,
      "producto_id": 12,
      "nombre": "Miel de montaña",
      "unidad_medida": "frasco",
      "cantidad": 2,
      "precio_unitario": 15.00,
      "descuento": 0,
      "subtotal": 30.00
    }
  ],
  "total": 57.03
}
```

### Ejemplo de respuesta de error (`409 Conflict` — Stock insuficiente)
```json
{
  "error": {
    "codigo": "STOCK_INSUFICIENTE",
    "mensaje": "No hay stock suficiente para completar el pedido.",
    "detalles": [
      {
        "campo": "items[0].cantidad",
        "mensaje": "Producto 10: solicitado 3, disponible 1."
      }
    ]
  }
}
```

---

## 2. Consultar un pedido por ID (`GET /pedidos/:id`)

### Especificación

| Aspecto | Definición |
| :--- | :--- |
| **Método HTTP y ruta** | `GET /pedidos/:id` |
| **Parámetros de URL** | `id` (`number`, entero positivo obligatorio): identificador del pedido. |
| **Body de entrada** | No aplica. |
| **Campos obligatorios / opcionales** | Solo el parámetro de ruta `id` (obligatorio). |
| **Respuesta exitosa** | `200 OK` — Devuelve el pedido completo con datos de cooperativa, cliente, detalle de `items` y `total` calculado desde `items_pedido`. |
| **Posibles errores** | `400 Bad Request` (`id` no es un entero positivo válido), `404 Not Found` (no existe pedido con ese `id`), `500 Internal Server Error`. |

### Reglas de negocio aplicables
1. **Validación de parámetro:** Si `:id` no es un entero positivo, se responde `400 Bad Request` antes de consultar la base de datos.
2. **Cálculo dinámico del total:** El campo `total` no se lee de una columna almacenada sino que se calcula a partir de `items_pedido` (`precio_unitario * cantidad * (1 - descuento)`), redondeado a 2 decimales.
3. **Preservación histórica:** Los precios y descuentos mostrados en `items` corresponden a los registrados en `items_pedido` al momento de crear el pedido, aunque el precio vigente en `productos` haya cambiado posteriormente.

### Ejemplo de solicitud
```http
GET /pedidos/25
```

### Ejemplo de respuesta exitosa (`200 OK`)
```json
{
  "id": 25,
  "estado": "pendiente",
  "creado_en": "2026-11-28T01:45:00.000Z",
  "cooperativa": {
    "id": 1,
    "nombre": "Cooperativa Quebrada Norte"
  },
  "cliente": {
    "id": 4,
    "nombre": "María Gómez"
  },
  "items": [
    {
      "id": 41,
      "producto_id": 10,
      "nombre": "Quinoa orgánica",
      "unidad_medida": "kg",
      "cantidad": 3,
      "precio_unitario": 10.01,
      "descuento": 0.1,
      "subtotal": 27.03
    },
    {
      "id": 42,
      "producto_id": 12,
      "nombre": "Miel de montaña",
      "unidad_medida": "frasco",
      "cantidad": 2,
      "precio_unitario": 15.00,
      "descuento": 0,
      "subtotal": 30.00
    }
  ],
  "total": 57.03
}
```

### Ejemplo de respuesta de error (`404 Not Found`)
```json
{
  "error": {
    "codigo": "PEDIDO_NO_ENCONTRADO",
    "mensaje": "No se encontró un pedido con id 999."
  }
}
```

---

## 3. Cambiar el estado de un pedido (`PATCH /pedidos/:id/estado`)

### Especificación

| Aspecto | Definición |
| :--- | :--- |
| **Método HTTP y ruta** | `PATCH /pedidos/:id/estado` |
| **Parámetros de URL** | `id` (`number`, entero positivo obligatorio): identificador del pedido. |
| **Campos obligatorios (Body)** | `estado` (`string`): uno de `"pendiente"`, `"confirmado"`, `"cancelado"`, `"entregado"`. |
| **Campos opcionales (Body)** | Ninguno. |
| **Respuesta exitosa** | `200 OK` — Devuelve el pedido con el nuevo `estado` actualizado. |
| **Posibles errores** | `400 Bad Request` (`id` inválido o JSON malformado), `404 Not Found` (pedido inexistente), `409 Conflict` (transición de estado no permitida), `422 Unprocessable Entity` (`estado` faltante o fuera de los 4 valores válidos), `500 Internal Server Error`. |

### Reglas de negocio aplicables
1. **Estados válidos:** Solo se aceptan `'pendiente'`, `'confirmado'`, `'cancelado'` y `'entregado'`.
2. **Máquina de transiciones aprobada:**
   - `pendiente` -> `confirmado` | `cancelado`
   - `confirmado` -> `entregado` | `cancelado`
   - `cancelado` -> *(estado final, sin transiciones)*
   - `entregado` -> *(estado final, sin transiciones)*
3. **Restitución de stock al cancelar:** Si un pedido pasa a `cancelado` desde `pendiente` o `confirmado`, dentro de una transacción se reintegra al `stock` de cada producto la `cantidad` registrada en `items_pedido`.

### Ejemplo de solicitud
```json
PATCH /pedidos/25/estado
Content-Type: application/json

{
  "estado": "confirmado"
}
```

### Ejemplo de respuesta exitosa (`200 OK`)
```json
{
  "id": 25,
  "cooperativa_id": 1,
  "cliente_id": 4,
  "estado": "confirmado",
  "creado_en": "2026-11-28T01:45:00.000Z"
}
```

### Ejemplo de respuesta de error (`409 Conflict` — Transición inválida)
```json
{
  "error": {
    "codigo": "TRANSICION_ESTADO_INVALIDA",
    "mensaje": "No se puede cambiar el estado de 'entregado' a 'cancelado'."
  }
}
```

---

## Decisiones pendientes

> [!TIP]
> Sin decisiones pendientes. El contrato REST de `POST /pedidos`, `GET /pedidos/:id` y `PATCH /pedidos/:id/estado` quedó completamente aprobado y listo para implementar cuando lo indiques.
