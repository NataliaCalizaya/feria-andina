import { AppError } from "../../errors/AppError";
import type { DetalleError } from "../types/pedidos.types";
import type { ListarProductosQuery } from "../types/productos.types";

const PATRON_ENTERO_POSITIVO = /^[1-9]\d*$/;

function parsearEnteroPositivoQuery(valor: unknown): number | null {
  if (typeof valor !== "string" || !PATRON_ENTERO_POSITIVO.test(valor)) {
    return null;
  }

  const numero = Number(valor);
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    return null;
  }

  return numero;
}

/**
 * Valida los query params de GET /productos (`cooperativaId` obligatorio y `pagina` opcional).
 * Lanza `AppError` 400 cuando algún parámetro falta o no es un entero positivo válido.
 */
export function validarListarProductosQuery(
  query: unknown,
): ListarProductosQuery {
  if (typeof query !== "object" || query === null || Array.isArray(query)) {
    throw new AppError(
      400,
      "DATOS_INVALIDOS",
      "Los parámetros de consulta son inválidos.",
    );
  }

  const params = query as Record<string, unknown>;
  const detalles: DetalleError[] = [];

  const cooperativaId = parsearEnteroPositivoQuery(params.cooperativaId);
  if (params.cooperativaId === undefined) {
    detalles.push({
      campo: "cooperativaId",
      mensaje: "El parámetro cooperativaId es obligatorio.",
    });
  } else if (cooperativaId === null) {
    detalles.push({
      campo: "cooperativaId",
      mensaje: "Debe ser un entero positivo.",
    });
  }

  let pagina = 1;
  if (params.pagina !== undefined) {
    const paginaParseada = parsearEnteroPositivoQuery(params.pagina);
    if (paginaParseada === null) {
      detalles.push({
        campo: "pagina",
        mensaje: "Debe ser un entero positivo mayor o igual a 1.",
      });
    } else {
      pagina = paginaParseada;
    }
  }

  if (detalles.length > 0 || cooperativaId === null) {
    throw new AppError(
      400,
      "DATOS_INVALIDOS",
      "Los parámetros de consulta son inválidos.",
      detalles,
    );
  }

  return {
    cooperativaId,
    pagina,
  };
}
