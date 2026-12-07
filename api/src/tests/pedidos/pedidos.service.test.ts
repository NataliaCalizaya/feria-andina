import { describe, expect, it } from "vitest";
import { AppError } from "../../errors/AppError";
import { crearPedido } from "../../services/pedidos.service";
import type {
  ClienteDb,
  EjecutorTransaccion,
} from "../../services/types/pedidos.types";

interface ProductoMock {
  id: number;
  cooperativaId: number;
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
  pedidos: Array<{ id: number; cooperativaId: number; cliente_id: number; estado: string }>;
  itemsPedido: Array<{
    id: number;
    pedido_id: number;
    producto_id: number;
    cantidad: number;
    precio_unitario: number;
    descuento: number;
  }>;
  confirmado: boolean;
  revertido: boolean;
}

function crearDbMock(inicial?: Partial<EstadoDbMock>): {
  estado: EstadoDbMock;
  ejecutarTx: EjecutorTransaccion;
} {
  const estado: EstadoDbMock = {
    cooperativas: inicial?.cooperativas ?? [{ id: 1, activa: true }],
    clientes: inicial?.clientes ?? [{ id: 4 }],
    productos: inicial?.productos ?? [
      {
        id: 10,
        cooperativaId: 1,
        nombre: "Quinoa orgánica",
        unidad_medida: "kg",
        precio: 10.01,
        stock: 5,
        activo: true,
      },
      {
        id: 12,
        cooperativaId: 1,
        nombre: "Miel de montaña",
        unidad_medida: "frasco",
        precio: 15.0,
        stock: 10,
        activo: true,
      },
    ],
    pedidos: [],
    itemsPedido: [],
    confirmado: false,
    revertido: false,
  };

  const cliente: ClienteDb = {
    async query<T extends Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<{ rows: T[] }> {
      if (sql.includes("FROM cooperativas")) {
        const id = params[0] as number;
        const rows = estado.cooperativas.filter((c) => c.id === id);
        return { rows: rows as unknown as T[] };
      }

      if (sql.includes("FROM clientes")) {
        const id = params[0] as number;
        const rows = estado.clientes.filter((c) => c.id === id);
        return { rows: rows as unknown as T[] };
      }

      if (sql.includes("FROM productos")) {
        const ids = params[0] as number[];
        const rows = estado.productos.filter((p) => ids.includes(p.id));
        return { rows: rows as unknown as T[] };
      }

      if (sql.includes("UPDATE productos SET stock")) {
        const cantidad = params[0] as number;
        const id = params[1] as number;
        const producto = estado.productos.find((p) => p.id === id);
        if (producto) {
          producto.stock -= cantidad;
        }
        return { rows: [] };
      }

      if (sql.includes("INSERT INTO pedidos")) {
        const nuevo = {
          id: estado.pedidos.length + 1,
          cooperativaId: params[0] as number,
          cliente_id: params[1] as number,
          estado: "pendiente",
          creado_en: "2026-11-28T02:15:00.000Z",
        };
        estado.pedidos.push(nuevo);
        return { rows: [nuevo as unknown as T] };
      }

      if (sql.includes("INSERT INTO items_pedido")) {
        const nuevoItem = {
          id: estado.itemsPedido.length + 1,
          pedido_id: params[0] as number,
          producto_id: params[1] as number,
          cantidad: params[2] as number,
          precio_unitario: params[3] as number,
          descuento: params[4] as number,
        };
        estado.itemsPedido.push(nuevoItem);
        return { rows: [{ id: nuevoItem.id } as unknown as T] };
      }

      return { rows: [] };
    },
  };

  const ejecutarTx: EjecutorTransaccion = async (operacion) => {
    const snapshotProductos = estado.productos.map((p) => ({ ...p }));
    try {
      const resultado = await operacion(cliente);
      estado.confirmado = true;
      return resultado;
    } catch (error) {
      estado.productos = snapshotProductos;
      estado.pedidos = [];
      estado.itemsPedido = [];
      estado.revertido = true;
      throw error;
    }
  };

  return { estado, ejecutarTx };
}

describe("crearPedido", () => {
  it("crea el pedido, descuenta el stock, guarda el precio histórico y calcula el total", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    const resultado = await crearPedido(
      {
        cooperativaId: 1,
        cliente_id: 4,
        items: [
          { producto_id: 10, cantidad: 3, descuento: 0.1 },
          { producto_id: 12, cantidad: 2, descuento: 0 },
        ],
      },
      ejecutarTx,
    );

    expect(estado.confirmado).toBe(true);
    expect(resultado.estado).toBe("pendiente");
    expect(resultado.total).toBe(57.03);
    expect(resultado.items).toHaveLength(2);
    expect(estado.productos[0].stock).toBe(2);
    expect(estado.productos[1].stock).toBe(8);
  });

  it("responde 404 si la cooperativa no existe", async () => {
    const { estado, ejecutarTx } = crearDbMock({ cooperativas: [] });

    try {
      await crearPedido(
        {
          cooperativaId: 99,
          cliente_id: 4,
          items: [{ producto_id: 10, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(404);
      expect((error as AppError).codigo).toBe("COOPERATIVA_NO_ENCONTRADA");
      expect(estado.revertido).toBe(true);
    }
  });

  it("responde 404 si algún producto no existe", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    try {
      await crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 999, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(404);
      expect((error as AppError).codigo).toBe("PRODUCTO_NO_ENCONTRADO");
      expect(estado.revertido).toBe(true);
    }
  });

  it("responde 409 si el producto pertenece a otra cooperativa", async () => {
    const { estado, ejecutarTx } = crearDbMock({
      productos: [
        {
          id: 10,
          cooperativaId: 2,
          nombre: "Quinoa orgánica",
          unidad_medida: "kg",
          precio: 10.01,
          stock: 5,
          activo: true,
        },
      ],
    });

    try {
      await crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 10, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(409);
      expect((error as AppError).codigo).toBe("PRODUCTO_OTRA_COOPERATIVA");
      expect(estado.revertido).toBe(true);
    }
  });

  it("responde 409 Conflict cuando no hay stock suficiente y revierte la transacción", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    try {
      await crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [
            { producto_id: 12, cantidad: 2, descuento: 0 },
            { producto_id: 10, cantidad: 8, descuento: 0 },
          ],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(409);
      expect(appError.codigo).toBe("STOCK_INSUFICIENTE");
      expect(appError.detalles).toEqual([
        {
          campo: "items[1].cantidad",
          mensaje: "Producto 10: solicitado 8, disponible 5.",
        },
      ]);
      expect(estado.revertido).toBe(true);
      expect(estado.pedidos).toHaveLength(0);
      expect(estado.itemsPedido).toHaveLength(0);
      expect(estado.productos[0].stock).toBe(5);
      expect(estado.productos[1].stock).toBe(10);
    }
  });

  it("acepta la cantidad exacta al stock disponible y deja el stock en cero", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    const resultado = await crearPedido(
      {
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 5, descuento: 0 }],
      },
      ejecutarTx,
    );

    expect(estado.confirmado).toBe(true);
    expect(resultado.total).toBe(50.05);
    expect(estado.productos[0].stock).toBe(0);
  });

  it("rechaza con 409 cuando la cantidad supera el stock por una unidad", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    try {
      await crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 10, cantidad: 6, descuento: 0 }],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(409);
      expect(appError.codigo).toBe("STOCK_INSUFICIENTE");
      expect(appError.detalles).toEqual([
        {
          campo: "items[0].cantidad",
          mensaje: "Producto 10: solicitado 6, disponible 5.",
        },
      ]);
      expect(estado.revertido).toBe(true);
      expect(estado.productos[0].stock).toBe(5);
    }
  });

  it("rechaza con 409 un producto sin stock", async () => {
    const { ejecutarTx } = crearDbMock({
      productos: [
        {
          id: 15,
          cooperativaId: 1,
          nombre: "Papa andina morada",
          unidad_medida: "kg",
          precio: 8.5,
          stock: 0,
          activo: true,
        },
      ],
    });

    await expect(
      crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 15, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      codigo: "STOCK_INSUFICIENTE",
    });
  });

  it("acumula un detalle por cada ítem con stock insuficiente", async () => {
    const { ejecutarTx } = crearDbMock();

    try {
      await crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [
            { producto_id: 10, cantidad: 6, descuento: 0 },
            { producto_id: 12, cantidad: 11, descuento: 0 },
          ],
        },
        ejecutarTx,
      );
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).detalles).toEqual([
        {
          campo: "items[0].cantidad",
          mensaje: "Producto 10: solicitado 6, disponible 5.",
        },
        {
          campo: "items[1].cantidad",
          mensaje: "Producto 12: solicitado 11, disponible 10.",
        },
      ]);
    }
  });

  it("rechaza con 409 un producto inactivo", async () => {
    const { ejecutarTx } = crearDbMock({
      productos: [
        {
          id: 10,
          cooperativaId: 1,
          nombre: "Quinoa orgánica",
          unidad_medida: "kg",
          precio: 10.01,
          stock: 5,
          activo: false,
        },
      ],
    });

    await expect(
      crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 10, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      codigo: "PRODUCTO_INACTIVO",
    });
  });

  it("rechaza con 409 una cooperativa inactiva", async () => {
    const { ejecutarTx } = crearDbMock({
      cooperativas: [{ id: 1, activa: false }],
    });

    await expect(
      crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 4,
          items: [{ producto_id: 10, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      codigo: "COOPERATIVA_INACTIVA",
    });
  });

  it("rechaza con 404 un cliente inexistente", async () => {
    const { ejecutarTx } = crearDbMock({ clientes: [] });

    await expect(
      crearPedido(
        {
          cooperativaId: 1,
          cliente_id: 999,
          items: [{ producto_id: 10, cantidad: 1, descuento: 0 }],
        },
        ejecutarTx,
      ),
    ).rejects.toMatchObject({
      statusCode: 404,
      codigo: "CLIENTE_NO_ENCONTRADO",
    });
  });

  it("aplica el descuento límite de 100% y deja el total en cero", async () => {
    const { estado, ejecutarTx } = crearDbMock();

    const resultado = await crearPedido(
      {
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 2, descuento: 1 }],
      },
      ejecutarTx,
    );

    expect(resultado.items[0].subtotal).toBe(0);
    expect(resultado.total).toBe(0);
    expect(estado.productos[0].stock).toBe(3);
  });
});
