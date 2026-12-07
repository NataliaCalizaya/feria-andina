import { describe, expect, it } from "vitest";
import { AppError } from "../../errors/AppError";
import { validarCrearPedido } from "../../services/validations/pedidos.validation";

describe("validarCrearPedido", () => {
  it("valida un payload correcto y asigna descuento 0 por defecto", () => {
    const resultado = validarCrearPedido({
      cooperativaId: 1,
      cliente_id: 4,
      items: [
        { producto_id: 10, cantidad: 3, descuento: 0.1 },
        { producto_id: 12, cantidad: 2 },
      ],
    });

    expect(resultado).toEqual({
      cooperativaId: 1,
      cliente_id: 4,
      items: [
        { producto_id: 10, cantidad: 3, descuento: 0.1 },
        { producto_id: 12, cantidad: 2, descuento: 0 },
      ],
    });
  });

  it("lanza 400 cuando faltan campos obligatorios o tienen tipo inválido", () => {
    expect(() =>
      validarCrearPedido({
        cooperativaId: "1",
        cliente_id: 0,
        items: null,
      }),
    ).toThrow(AppError);

    try {
      validarCrearPedido({ cooperativaId: "1", cliente_id: 0, items: null });
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(400);
      expect((error as AppError).codigo).toBe("DATOS_INVALIDOS");
    }
  });

  it("lanza 422 cuando items está vacío", () => {
    try {
      validarCrearPedido({
        cooperativaId: 1,
        cliente_id: 4,
        items: [],
      });
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(422);
    }
  });

  it("lanza 422 cuando la cantidad es <= 0 o el descuento está fuera de [0, 1]", () => {
    try {
      validarCrearPedido({
        cooperativaId: 1,
        cliente_id: 4,
        items: [{ producto_id: 10, cantidad: 0, descuento: 1.5 }],
      });
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(422);
      expect(appError.detalles).toHaveLength(2);
    }
  });

  it("lanza 422 cuando se supera el máximo de ítems por pedido", () => {
    const items = Array.from({ length: 51 }, (_, indice) => ({
      producto_id: indice + 1,
      cantidad: 1,
    }));

    try {
      validarCrearPedido({ cooperativaId: 1, cliente_id: 4, items });
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(422);
      expect(appError.codigo).toBe("VALIDACION_FALLIDA");
      expect(appError.detalles).toEqual([
        { campo: "items", mensaje: "Máximo 50 ítems por pedido." },
      ]);
    }
  });

  it("acepta exactamente el máximo de ítems por pedido", () => {
    const items = Array.from({ length: 50 }, (_, indice) => ({
      producto_id: indice + 1,
      cantidad: 1,
    }));

    const resultado = validarCrearPedido({
      cooperativaId: 1,
      cliente_id: 4,
      items,
    });

    expect(resultado.items).toHaveLength(50);
  });

  it("lanza 422 cuando se repiten productos en el mismo pedido", () => {
    try {
      validarCrearPedido({
        cooperativaId: 1,
        cliente_id: 4,
        items: [
          { producto_id: 10, cantidad: 1 },
          { producto_id: 10, cantidad: 2 },
        ],
      });
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(422);
    }
  });
});
