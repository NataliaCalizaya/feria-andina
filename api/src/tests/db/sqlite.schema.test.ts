import { afterEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import {
  crearConsultorSqlite,
  inicializarBdSqlite,
} from "../../config/sqlite";

describe("Esquema SQLite de Feria Andina", () => {
  let db: DatabaseSync | null = null;

  afterEach(() => {
    db?.close();
    db = null;
  });

  it("crea las 6 tablas del modelo y carga los datos semilla", () => {
    db = inicializarBdSqlite(":memory:", true);

    const tablas = db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
         ORDER BY name ASC`,
      )
      .all() as Array<{ name: string }>;

    expect(tablas.map((t) => t.name)).toEqual([
      "clientes",
      "contactos",
      "cooperativas",
      "items_pedido",
      "pedidos",
      "productos",
    ]);
  });

  it("aplica restricciones CHECK y claves foráneas del modelo", () => {
    db = inicializarBdSqlite(":memory:", true);

    expect(() => {
      db!
        .prepare(
          `INSERT INTO productos ("cooperativaId", nombre, unidad_medida, precio, stock, activo)
           VALUES (1, 'Producto inválido', 'kg', 10, -1, 1)`,
        )
        .run();
    }).toThrow();

    expect(() => {
      db!
        .prepare(
          `INSERT INTO productos ("cooperativaId", nombre, unidad_medida, precio, stock, activo)
           VALUES (999, 'Sin cooperativa', 'kg', 10, 5, 1)`,
        )
        .run();
    }).toThrow();
  });

  it("ejecuta consultas parametrizadas de productos activos por cooperativaId", async () => {
    db = inicializarBdSqlite(":memory:", true);
    const consultor = crearConsultorSqlite(db);

    const resultado = await consultor.query<{
      id: number;
      nombre: string;
      unidad_medida: string;
      precio: number;
      stock: number;
    }>(
      `SELECT id, nombre, unidad_medida, precio, stock
       FROM productos
       WHERE "cooperativaId" = $1 AND activo = TRUE
       ORDER BY id ASC
       LIMIT $2 OFFSET $3`,
      [1, 20, 0],
    );

    expect(resultado.rows).toHaveLength(3);
    expect(resultado.rows[0]).toEqual({
      id: 10,
      nombre: "Quinoa orgánica",
      unidad_medida: "kg",
      precio: 10.01,
      stock: 5,
    });
    expect(resultado.rows.some((p) => p.stock === 0)).toBe(true);
    expect(resultado.rows.some((p) => p.id === 16)).toBe(false);
  });
});
