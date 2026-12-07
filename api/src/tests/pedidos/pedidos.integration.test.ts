import type { Express } from "express";
import type { DatabaseSync } from "node:sqlite";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

let app: Express;
let db: DatabaseSync;
const entornoPrevio = {
  useSqlite: process.env.USE_SQLITE,
  sqlitePath: process.env.SQLITE_PATH,
};

beforeAll(async () => {
  // Base SQLite en memoria: esquema + semilla, sin tocar datos reales.
  process.env.USE_SQLITE = "true";
  process.env.SQLITE_PATH = ":memory:";
  ({ app } = await import("../../app"));
  const { obtenerDbSqlite } = await import("../../config/sqlite");
  db = obtenerDbSqlite();
});

afterAll(() => {
  db.close();
  if (entornoPrevio.useSqlite === undefined) delete process.env.USE_SQLITE;
  else process.env.USE_SQLITE = entornoPrevio.useSqlite;
  if (entornoPrevio.sqlitePath === undefined) delete process.env.SQLITE_PATH;
  else process.env.SQLITE_PATH = entornoPrevio.sqlitePath;
});

beforeEach(() => {
  // Restaura la semilla: sin pedidos y con los stocks originales.
  db.exec(`
    DELETE FROM items_pedido;
    DELETE FROM pedidos;
    UPDATE productos SET stock = 5, activo = 1 WHERE id = 10;
    UPDATE productos SET stock = 10, activo = 1 WHERE id = 12;
    UPDATE productos SET stock = 0, activo = 1 WHERE id = 15;
    UPDATE productos SET stock = 4, activo = 0 WHERE id = 16;
  `);
});

function stockDe(productoId: number): number {
  const fila = db
    .prepare("SELECT stock FROM productos WHERE id = ?")
    .get(productoId) as { stock: number };
  return fila.stock;
}

function contarFilas(tabla: "pedidos" | "items_pedido"): number {
  const fila = db
    .prepare(`SELECT COUNT(*) AS total FROM ${tabla}`)
    .get() as { total: number };
  return fila.total;
}

describe("POST /pedidos (integración con Supertest y base de prueba)", () => {
  it("crea un pedido válido, descuenta el stock y persiste cabecera e ítems", async () => {
    const respuesta = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 12, cantidad: 3, descuento: 0.1 }],
      });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      cooperativaId: 1,
      cliente_id: 4,
      estado: "pendiente",
      total: 40.5,
    });
    expect(stockDe(12)).toBe(7);
    expect(contarFilas("pedidos")).toBe(1);
    expect(contarFilas("items_pedido")).toBe(1);
  });

  it("descuenta exactamente el stock disponible y lo deja en cero", async () => {
    const respuesta = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 5 }],
      });

    expect(respuesta.status).toBe(201);
    expect(stockDe(10)).toBe(0);
  });

  it("no expone la cabecera X-Powered-By", async () => {
    const respuesta = await request(app)
      .get("/productos")
      .query({ cooperativaId: "1" });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["x-powered-by"]).toBeUndefined();
  });

  it("devuelve 400 cuando el cuerpo es inválido", async () => {
    const respuesta = await request(app)
      .post("/pedidos")
      .send({ cooperativaId: "1", items: [] });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe("DATOS_INVALIDOS");
    expect(contarFilas("pedidos")).toBe(0);
    expect(stockDe(10)).toBe(5);
  });

  it("devuelve 409 sin descontar stock cuando la cantidad supera el disponible", async () => {
    const respuesta = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 6 }],
      });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("STOCK_INSUFICIENTE");
    expect(respuesta.body.error.detalles).toEqual([
      {
        campo: "items[0].cantidad",
        mensaje: "Producto 10: solicitado 6, disponible 5.",
      },
    ]);
    expect(stockDe(10)).toBe(5);
    expect(contarFilas("pedidos")).toBe(0);
    expect(contarFilas("items_pedido")).toBe(0);
  });
});
