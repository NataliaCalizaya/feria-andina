import type { DetalleError } from "../services/types/pedidos.types";

/** Error controlado de dominio o validación mapeado a una respuesta HTTP uniforme. */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly codigo: string;
  public readonly detalles?: DetalleError[];

  constructor(
    statusCode: number,
    codigo: string,
    mensaje: string,
    detalles?: DetalleError[],
  ) {
    super(mensaje);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}
