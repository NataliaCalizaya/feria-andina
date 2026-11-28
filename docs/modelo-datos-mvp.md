# Plan: Modelo de datos del MVP — API de pedidos de Feria Andina

## Objetivo
Definir el modelo de datos relacional actualizado en **PostgreSQL** para el MVP de la API de pedidos de Feria Andina, incorporando las decisiones confirmadas (`SERIAL`, baja lógica, tabla compartida de `contactos`, tabla `clientes`, `descuento` en `items_pedido` y cálculo dinámico del total del pedido).

> [!NOTE]
> Este documento actualiza el diseño previo antes de generar código SQL o migraciones.

---

## 1. Descripción de las tablas

### `contactos`
Centraliza los datos de contacto compartidos tanto por cooperativas como por clientes.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único del registro de contacto. |
| `email` | `VARCHAR(150)` | No | — | Correo electrónico de contacto. |
| `telefono` | `VARCHAR(50)` | No | — | Teléfono o WhatsApp de contacto. |
| `direccion` | `VARCHAR(255)` | Sí | `NOT NULL` | Dirección física o punto de entrega/retiro. |
| `creado_en` | `TIMESTAMPTZ` | Sí | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación. |

- **Relaciones y cardinalidades:**
  - `contactos` **1 : 0..1** `cooperativas` — Un registro de contacto puede estar asociado a una cooperativa.
  - `contactos` **1 : 0..1** `clientes` — Un registro de contacto puede estar asociado a un cliente.

---

### `cooperativas`
Representa a las cooperativas productoras que ofrecen productos y reciben pedidos en la plataforma.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único de la cooperativa. |
| `nombre` | `VARCHAR(150)` | Sí | `NOT NULL` | Nombre comercial o razón social de la cooperativa. |
| `contacto_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `contactos(id)` | Datos de contacto de la cooperativa. |
| `activa` | `BOOLEAN` | Sí | `NOT NULL DEFAULT TRUE` | Indica si la cooperativa está activa en la plataforma. |
| `creado_en` | `TIMESTAMPTZ` | Sí | `NOT NULL DEFAULT NOW()` | Fecha y hora de alta en el sistema. |

- **Relaciones y cardinalidades:**
  - `cooperativas` **N : 1** `contactos` — Cada cooperativa referencia su registro en `contactos`.
  - `cooperativas` **1 : N** `productos` — Una cooperativa ofrece cero o muchos productos; cada producto pertenece a una única cooperativa.
  - `cooperativas` **1 : N** `pedidos` — Una cooperativa recibe cero o muchos pedidos; cada pedido pertenece a una única cooperativa.

---

### `clientes`
Representa a los compradores que realizan pedidos en Feria Andina.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único del cliente. |
| `nombre` | `VARCHAR(150)` | Sí | `NOT NULL` | Nombre completo o razón social del cliente. |
| `contacto_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `contactos(id)` | Datos de contacto del cliente. |

- **Relaciones y cardinalidades:**
  - `clientes` **N : 1** `contactos` — Cada cliente referencia su registro en `contactos`.
  - `clientes` **1 : N** `pedidos` — Un cliente puede realizar cero o muchos pedidos; cada pedido pertenece a un único cliente.

---

### `productos`
Catálogo de productos publicados por cada cooperativa, con precio, unidad de medida, stock y estado activo.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único del producto. |
| `cooperativa_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `cooperativas(id)` | Cooperativa propietaria del producto. |
| `nombre` | `VARCHAR(150)` | Sí | `NOT NULL` | Nombre del producto. |
| `unidad_medida` | `VARCHAR(50)` | Sí | `NOT NULL` | Unidad de comercialización (ej. `'kg'`, `'unidad'`, `'litro'`). |
| `precio` | `NUMERIC(12, 2)` | Sí | `NOT NULL`, `CHECK (precio >= 0)` | Precio unitario vigente del producto. |
| `stock` | `INTEGER` | Sí | `NOT NULL`, `CHECK (stock >= 0)` | Unidades disponibles en inventario. |
| `activo` | `BOOLEAN` | Sí | `NOT NULL DEFAULT TRUE` | Indica si el producto está habilitado para la venta. |
| `creado_en` | `TIMESTAMPTZ` | Sí | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación del producto. |

- **Relaciones y cardinalidades:**
  - `productos` **N : 1** `cooperativas` — Cada producto pertenece a una única cooperativa.
  - `productos` **1 : N** `items_pedido` — Un producto puede figurar en cero o muchos ítems de pedido.

---

### `pedidos`
Cabecera de cada pedido realizado por un cliente a una cooperativa. El total se calcula dinámicamente desde `items_pedido`.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único del pedido. |
| `cooperativa_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `cooperativas(id)` | Cooperativa a la que corresponde el pedido. |
| `cliente_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `clientes(id)` | Cliente que realiza el pedido. |
| `estado` | `VARCHAR(30)` | Sí | `NOT NULL DEFAULT 'pendiente'`, `CHECK (estado IN ('pendiente', 'confirmado', 'cancelado', 'entregado'))` | Estado actual del pedido. |
| `creado_en` | `TIMESTAMPTZ` | Sí | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación del pedido. |

- **Relaciones y cardinalidades:**
  - `pedidos` **N : 1** `cooperativas` — Cada pedido pertenece a una única cooperativa.
  - `pedidos` **N : 1** `clientes` — Cada pedido pertenece a un único cliente.
  - `pedidos` **1 : N** `items_pedido` — Un pedido contiene uno o muchos ítems.

---

### `items_pedido`
Detalle de los productos incluidos en un pedido. Registra la cantidad solicitada, el precio unitario y el descuento vigente al momento de realizar el pedido.

| Campo | Tipo de dato (PostgreSQL) | Obligatorio | Clave / Restricción | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | Sí | `PRIMARY KEY` | Identificador único del ítem. |
| `pedido_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `pedidos(id) ON DELETE CASCADE` | Pedido al que pertenece este ítem. |
| `producto_id` | `INTEGER` | Sí | `FOREIGN KEY` -> `productos(id)` | Producto solicitado. |
| `cantidad` | `INTEGER` | Sí | `NOT NULL`, `CHECK (cantidad > 0)` | Cantidad de unidades solicitadas. |
| `precio_unitario` | `NUMERIC(12, 2)` | Sí | `NOT NULL`, `CHECK (precio_unitario >= 0)` | Precio unitario del producto al momento del pedido. |
| `descuento` | `NUMERIC(5, 4)` | Sí | `NOT NULL DEFAULT 0`, `CHECK (descuento >= 0 AND descuento <= 1)` | Fracción de descuento aplicada al ítem (de `0` a `1`, alineado con `ItemCarrito`). |

- **Relaciones y cardinalidades:**
  - `items_pedido` **N : 1** `pedidos` — Cada ítem pertenece a un único pedido.
  - `items_pedido` **N : 1** `productos` — Cada ítem referencia a un único producto.

---

## 2. Diagrama entidad-relación (Mermaid)

```mermaid
erDiagram
    CONTACTOS ||--o| COOPERATIVAS : "pertenece a"
    CONTACTOS ||--o| CLIENTES : "pertenece a"
    COOPERATIVAS ||--o{ PRODUCTOS : "ofrece"
    COOPERATIVAS ||--o{ PEDIDOS : "recibe"
    CLIENTES ||--o{ PEDIDOS : "realiza"
    PEDIDOS ||--|{ ITEMS_PEDIDO : "contiene"
    PRODUCTOS ||--o{ ITEMS_PEDIDO : "figura en"

    CONTACTOS {
        serial id PK
        varchar email
        varchar telefono
        varchar direccion
        timestamptz creado_en
    }

    COOPERATIVAS {
        serial id PK
        varchar nombre
        integer contacto_id FK
        boolean activa
        timestamptz creado_en
    }

    CLIENTES {
        serial id PK
        varchar nombre
        integer contacto_id FK
    }

    PRODUCTOS {
        serial id PK
        integer cooperativa_id FK
        varchar nombre
        varchar unidad_medida
        numeric precio
        integer stock
        boolean activo
        timestamptz creado_en
    }

    PEDIDOS {
        serial id PK
        integer cooperativa_id FK
        integer cliente_id FK
        varchar estado
        timestamptz creado_en
    }

    ITEMS_PEDIDO {
        serial id PK
        integer pedido_id FK
        integer producto_id FK
        integer cantidad
        numeric precio_unitario
        numeric descuento
    }
```

---

## 3. Restricciones de integridad

1. **Integridad de entidad (Claves primarias):**
   - Todas las tablas utilizan `SERIAL` como clave primaria (`id`).

2. **Integridad referencial (Claves foráneas):**
   - `cooperativas.contacto_id` -> `contactos(id)` (`ON DELETE RESTRICT`).
   - `clientes.contacto_id` -> `contactos(id)` (`ON DELETE RESTRICT`).
   - `productos.cooperativa_id` -> `cooperativas(id)` (`ON DELETE RESTRICT`).
   - `pedidos.cooperativa_id` -> `cooperativas(id)` (`ON DELETE RESTRICT`).
   - `pedidos.cliente_id` -> `clientes(id)` (`ON DELETE RESTRICT`).
   - `items_pedido.pedido_id` -> `pedidos(id)` (`ON DELETE CASCADE`).
   - `items_pedido.producto_id` -> `productos(id)` (`ON DELETE RESTRICT`).

3. **Integridad de dominio (`CHECK` y `NOT NULL`):**
   - `productos.precio >= 0` y `productos.stock >= 0`.
   - `pedidos.estado IN ('pendiente', 'confirmado', 'cancelado', 'entregado')`.
   - `items_pedido.cantidad > 0`.
   - `items_pedido.precio_unitario >= 0`.
   - `items_pedido.descuento >= 0 AND items_pedido.descuento <= 1`.
   - Cálculo del total del pedido: $\sum (\text{precio\_unitario} \times \text{cantidad} \times (1 - \text{descuento}))$ redondeado a 2 decimales al consultar desde `items_pedido`.

4. **Integridad de unicidad (`UNIQUE`):**
   - `UNIQUE (pedido_id, producto_id)` en `items_pedido` para evitar filas duplicadas del mismo producto en un mismo pedido.
   - `UNIQUE (contacto_id)` en `cooperativas` y `clientes` para garantizar que cada registro de contacto pertenezca a una sola entidad.

5. **Consistencia cooperativa–pedido–producto:**
   - Todos los productos en `items_pedido` deben pertenecer a la misma `cooperativa_id` que figura en `pedidos.cooperativa_id`. Se valida únicamente en la lógica transaccional de la API al crear el pedido.

---

## 4. Decisiones pendientes

> [!TIP]
> Sin decisiones pendientes. Todas las definiciones del modelo de datos del MVP quedaron confirmadas y listas para el paso de implementación SQL cuando lo indiques.
