import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClienteDb } from "../../services/types/pedidos.types";

interface ProductoMock {
  id: number;
  cooperativa_id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
  activo: boolean;
}

interface EstadoDbMock {
  cooperativas: Array<{ id: number; activa: boolean }>;
  clientes: Array<{ id: number }>;
  productos: ProductoMock[];
  pedidos: Array<{
    id: number;
    cooperativa_id: number;
    cliente_id: number;
    estado: string;
  }>;
  itemsPedido: Array<{
    id: number;
    pedido_id: number;
    producto_id: number;
    cantidad: number;
    precio_unitario: number;
    descuento: number;
  }>;
  fallarAlInsertarItem: boolean;
  transaccionesConfirmadas: number;
  transaccionesRevertidas: number;
}

const estadoDb: EstadoDbMock = {
  cooperativas: [],
  clientes: [],
  productos: [],
  pedidos: [],
  itemsPedido: [],
  fallarAlInsertarItem: false,
  transaccionesConfirmadas: 0,
  transaccionesRevertidas: 0,
};

function reiniciarEstadoDb(): void {
  estadoDb.cooperativas = [{ id: 1, activa: true }];
  estadoDb.clientes = [{ id: 4 }];
  estadoDb.productos = [
    {
      id: 10,
      cooperativa_id: 1,
      nombre: "Quinoa orgánica",
      unidad_medida: "kg",
      precio: 10.01,
      stock: 5,
      activo: true,
    },
    {
      id: 12,
      cooperativa_id: 1,
      nombre: "Miel de montaña",
      unidad_medida: "frasco",
      precio: 15.0,
      stock: 10,
      activo: true,
    },
  ];
  estadoDb.pedidos = [];
  estadoDb.itemsPedido = [];
  estadoDb.fallarAlInsertarItem = false;
  estadoDb.transaccionesConfirmadas = 0;
  estadoDb.transaccionesRevertidas = 0;
}

vi.mock("../../config/db", () => ({
  pool: {},
  async ejecutarEnTransaccion<T>(
    operacion: (cliente: ClienteDb) => Promise<T>,
  ): Promise<T> {
    const snapshotProductos = estadoDb.productos.map((p) => ({ ...p }));
    const snapshotPedidos = [...estadoDb.pedidos];
    const snapshotItems = [...estadoDb.itemsPedido];

    const cliente: ClienteDb = {
      async query<R extends Record<string, unknown>>(
        sql: string,
        params: readonly unknown[] = [],
      ): Promise<{ rows: R[] }> {
        if (sql.includes("FROM cooperativas")) {
          const id = params[0] as number;
          return {
            rows: estadoDb.cooperativas.filter(
              (c) => c.id === id,
            ) as unknown as R[],
          };
        }

        if (sql.includes("FROM clientes")) {
          const id = params[0] as number;
          return {
            rows: estadoDb.clientes.filter(
              (c) => c.id === id,
            ) as unknown as R[],
          };
        }

        if (sql.includes("FROM productos")) {
          const ids = params[0] as number[];
          return {
            rows: estadoDb.productos.filter((p) =>
              ids.includes(p.id),
            ) as unknown as R[],
          };
        }

        if (sql.includes("UPDATE productos SET stock")) {
          const cantidad = params[0] as number;
          const id = params[1] as number;
          const producto = estadoDb.productos.find((p) => p.id === id);
          if (producto) {
            producto.stock -= cantidad;
          }
          return { rows: [] };
        }

        if (sql.includes("INSERT INTO pedidos")) {
          const nuevoPedido = {
            id: estadoDb.pedidos.length + 1,
            cooperativa_id: params[0] as number,
            cliente_id: params[1] as number,
            estado: "pendiente",
            creado_en: "2026-11-28T02:20:00.000Z",
          };
          estadoDb.pedidos.push(nuevoPedido);
          return { rows: [nuevoPedido as unknown as R] };
        }

        if (sql.includes("INSERT INTO items_pedido")) {
          if (estadoDb.fallarAlInsertarItem) {
            throw new Error("Fallo simulado de PostgreSQL al insertar ítem");
          }

          const nuevoItem = {
            id: estadoDb.itemsPedido.length + 1,
            pedido_id: params[0] as number,
            producto_id: params[1] as number,
            cantidad: params[2] as number,
            precio_unitario: params[3] as number,
            descuento: params[4] as number,
          };
          estadoDb.itemsPedido.push(nuevoItem);
          return { rows: [{ id: nuevoItem.id } as unknown as R] };
        }

        return { rows: [] };
      },
    };

    try {
      const resultado = await operacion(cliente);
      estadoDb.transaccionesConfirmadas += 1;
      return resultado;
    } catch (error) {
      estadoDb.productos = snapshotProductos;
      estadoDb.pedidos = snapshotPedidos;
      estadoDb.itemsPedido = snapshotItems;
      estadoDb.transaccionesRevertidas += 1;
      throw error;
    }
  },
}));

import { app } from "../../app";

let servidor: http.Server;
let urlBase = "";

async function postPedidos(
  body: unknown,
): Promise<{ status: number; data: Record<string, unknown> }> {
  const respuesta = await fetch(`${urlBase}/pedidos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await respuesta.json()) as Record<string, unknown>;
  return { status: respuesta.status, data };
}

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    servidor = app.listen(0, "127.0.0.1", () => {
      const direccion = servidor.address() as AddressInfo;
      urlBase = `http://127.0.0.1:${direccion.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    servidor.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
});

beforeEach(() => {
  reiniciarEstadoDb();
});

describe("POST /pedidos (integración HTTP)", () => {
  describe("Casos exitosos", () => {
    it("crea un pedido con un producto y stock suficiente", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [{ producto_id: 12, cantidad: 2 }],
      });

      expect(status).toBe(201);
      expect(data).toMatchObject({
        id: 1,
        cooperativa_id: 1,
        cliente_id: 4,
        estado: "pendiente",
        total: 30,
      });
      expect(Array.isArray(data.items)).toBe(true);
      expect(data.items).toHaveLength(1);
      expect(estadoDb.pedidos).toHaveLength(1);
      expect(estadoDb.itemsPedido).toHaveLength(1);
      expect(estadoDb.productos[1].stock).toBe(8);
      expect(estadoDb.transaccionesConfirmadas).toBe(1);
    });

    it("crea un pedido con varios productos, aplica descuento y actualiza stock", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [
          { producto_id: 10, cantidad: 3, descuento: 0.1 },
          { producto_id: 12, cantidad: 2 },
        ],
      });

      expect(status).toBe(201);
      expect(data).toMatchObject({
        id: 1,
        cooperativa_id: 1,
        cliente_id: 4,
        estado: "pendiente",
        total: 57.03,
      });
      expect(data.items).toHaveLength(2);
      expect(estadoDb.pedidos).toHaveLength(1);
      expect(estadoDb.itemsPedido).toHaveLength(2);
      expect(estadoDb.productos[0].stock).toBe(2);
      expect(estadoDb.productos[1].stock).toBe(8);
      expect(estadoDb.transaccionesConfirmadas).toBe(1);
    });
  });

  describe("Casos de error", () => {
    it("devuelve 400 cuando el body es incompleto o inválido", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: "1",
        items: [],
      });

      expect(status).toBe(400);
      expect(data).toHaveProperty("error.codigo", "DATOS_INVALIDOS");
      expect(data).toHaveProperty("error.detalles");
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
      expect(estadoDb.productos[1].stock).toBe(10);
    });

    it("devuelve 404 cuando la cooperativa no existe", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 999,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 1 }],
      });

      expect(status).toBe(404);
      expect(data).toHaveProperty("error.codigo", "COOPERATIVA_NO_ENCONTRADA");
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
      expect(estadoDb.transaccionesRevertidas).toBe(1);
    });

    it("devuelve 404 cuando el producto no existe", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [{ producto_id: 999, cantidad: 1 }],
      });

      expect(status).toBe(404);
      expect(data).toHaveProperty("error.codigo", "PRODUCTO_NO_ENCONTRADO");
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
      expect(estadoDb.transaccionesRevertidas).toBe(1);
    });

    it("devuelve 422 cuando la cantidad es cero o negativa", async () => {
      const respuestaCero = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 0 }],
      });
      expect(respuestaCero.status).toBe(422);
      expect(respuestaCero.data).toHaveProperty(
        "error.codigo",
        "VALIDACION_FALLIDA",
      );

      const respuestaNegativa = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: -2 }],
      });
      expect(respuestaNegativa.status).toBe(422);
      expect(respuestaNegativa.data).toHaveProperty(
        "error.codigo",
        "VALIDACION_FALLIDA",
      );

      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
    });

    it("devuelve 409 Conflict cuando el stock es insuficiente y no descuenta stock", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [
          { producto_id: 12, cantidad: 2 },
          { producto_id: 10, cantidad: 9 },
        ],
      });

      expect(status).toBe(409);
      expect(data).toHaveProperty("error.codigo", "STOCK_INSUFICIENTE");
      expect(data).toHaveProperty("error.detalles");
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.itemsPedido).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
      expect(estadoDb.productos[1].stock).toBe(10);
      expect(estadoDb.transaccionesRevertidas).toBe(1);
    });

    it("devuelve 422 cuando hay productos duplicados en el mismo pedido", async () => {
      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [
          { producto_id: 10, cantidad: 1 },
          { producto_id: 10, cantidad: 2 },
        ],
      });

      expect(status).toBe(422);
      expect(data).toHaveProperty("error.codigo", "VALIDACION_FALLIDA");
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
    });

    it("revierte toda la transacción si ocurre un error al persistir un ítem", async () => {
      estadoDb.fallarAlInsertarItem = true;
      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { status, data } = await postPedidos({
        cooperativa_id: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 3 }],
      });

      consoleErrorSpy.mockRestore();

      expect(status).toBe(500);
      expect(data).toHaveProperty("error.codigo", "ERROR_INTERNO");
      expect(estadoDb.transaccionesRevertidas).toBe(1);
      expect(estadoDb.pedidos).toHaveLength(0);
      expect(estadoDb.itemsPedido).toHaveLength(0);
      expect(estadoDb.productos[0].stock).toBe(5);
    });
  });
});
