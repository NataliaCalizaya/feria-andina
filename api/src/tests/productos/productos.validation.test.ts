import { describe, expect, it } from "vitest";
import { AppError } from "../../errors/AppError";
import { validarListarProductosQuery } from "../../services/validations/productos.validation";

describe("validarListarProductosQuery", () => {
  it("valida cooperativaId obligatorio y asigna pagina 1 por defecto", () => {
    const resultado = validarListarProductosQuery({ cooperativaId: "3" });

    expect(resultado).toEqual({
      cooperativaId: 3,
      pagina: 1,
    });
  });

  it("valida cooperativaId y pagina positivos explícitos", () => {
    const resultado = validarListarProductosQuery({
      cooperativaId: "2",
      pagina: "4",
    });

    expect(resultado).toEqual({
      cooperativaId: 2,
      pagina: 4,
    });
  });

  it("lanza AppError 400 cuando falta cooperativaId", () => {
    try {
      validarListarProductosQuery({});
      expect.unreachable("Debía lanzar AppError");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.statusCode).toBe(400);
      expect(appError.codigo).toBe("DATOS_INVALIDOS");
      expect(appError.detalles).toEqual([
        {
          campo: "cooperativaId",
          mensaje: "El parámetro cooperativaId es obligatorio.",
        },
      ]);
    }
  });

  it("lanza AppError 400 cuando cooperativaId o pagina tienen valores inválidos", () => {
    for (const queryInvalida of [
      { cooperativaId: "0" },
      { cooperativaId: "-1" },
      { cooperativaId: "1.5" },
      { cooperativaId: "abc" },
      { cooperativaId: ["1", "2"] },
      { cooperativaId: "1", pagina: "0" },
      { cooperativaId: "1", pagina: "-2" },
      { cooperativaId: "1", pagina: "2.5" },
      { cooperativaId: "1", pagina: "uno" },
      { cooperativaId: "1", pagina: ["1", "2"] },
    ]) {
      expect(() => validarListarProductosQuery(queryInvalida)).toThrow(AppError);
    }
  });
});
