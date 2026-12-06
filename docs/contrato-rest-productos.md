# Contrato REST · `GET /productos` (Feria Andina)

## Resumen

| Aspecto | Definición |
| :--- | :--- |
| **Método HTTP y ruta** | `GET /productos` |
| **Query params obligatorios** | `cooperativaId` (entero positivo `>= 1`) |
| **Query params opcionales** | `pagina` (entero positivo `>= 1`; por defecto `1`) |
| **Tamaño de página** | `20` productos por página (`LIMIT 20 OFFSET (pagina - 1) * 20`) |
| **Respuesta exitosa** | `200 OK` con `{ productos, pagina, porPagina }` |
| **Errores** | `400 Bad Request` (`DATOS_INVALIDOS`), `500 Internal Server Error` (`ERROR_INTERNO`) |

---

## Consulta SQL y seguridad

El servicio [productos.service.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/services/productos.service.ts) utiliza exclusivamente consultas parametrizadas (`$1`, `$2`, `$3`), filtra `activo = TRUE`, ordena de forma determinista por `id ASC` y proyecta únicamente las columnas que consume el frontend (`id`, `nombre`, `unidad_medida`, `precio`, `stock`):

```sql
SELECT id, nombre, unidad_medida, precio, stock
FROM productos
WHERE "cooperativaId" = $1 AND activo = TRUE
ORDER BY id ASC
LIMIT $2 OFFSET $3
```

Ante errores no controlados de base de datos, [errorHandler.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/middlewares/errorHandler.ts) responde HTTP `500` con `{ error: { codigo: "ERROR_INTERNO", mensaje: "Error interno del servidor." } }` sin exponer detalles internos.

---

## Ejemplos de solicitud y respuesta

### Solicitud exitosa (`200 OK`)

```http
GET /productos?cooperativaId=1&pagina=1
```

```json
{
  "productos": [
    {
      "id": 10,
      "nombre": "Quinoa orgánica",
      "unidad_medida": "kg",
      "precio": 10.01,
      "stock": 5
    },
    {
      "id": 15,
      "nombre": "Papa andina morada",
      "unidad_medida": "kg",
      "precio": 8.5,
      "stock": 0
    }
  ],
  "pagina": 1,
  "porPagina": 20
}
```

### Solicitud inválida (`400 Bad Request`)

```http
GET /productos?cooperativaId=1&pagina=0
```

```json
{
  "error": {
    "codigo": "DATOS_INVALIDOS",
    "mensaje": "Los parámetros de consulta son inválidos.",
    "detalles": [
      {
        "campo": "pagina",
        "mensaje": "Debe ser un entero positivo mayor o igual a 1."
      }
    ]
  }
}
```

---

## Ejecución local con SQLite (`USE_SQLITE=true`)

Para probar la API localmente sin un servidor PostgreSQL activo, [db.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/config/db.ts) y [sqlite.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/config/sqlite.ts) soportan `USE_SQLITE=true`, inicializando las 6 tablas de [schema.sqlite.sql](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/db/schema.sqlite.sql) y los datos iniciales de [seed.sqlite.sql](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/api/src/db/seed.sqlite.sql) en `api/data/feria-andina.sqlite` (configurable mediante `SQLITE_PATH`).
