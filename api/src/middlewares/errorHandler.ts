import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError";
import type { DetalleError } from "../services/types/pedidos.types";

interface CuerpoError {
  error: {
    codigo: string;
    mensaje: string;
    detalles?: DetalleError[];
  };
}

function esErrorDeSintaxisJson(error: Error): boolean {
  return (
    error instanceof SyntaxError &&
    "status" in error &&
    (error as Error & { status?: unknown }).status === 400
  );
}

/** Middleware global que serializa todas las excepciones al formato JSON uniforme del contrato. */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  void _req;
  void _next;

  if (err instanceof AppError) {
    const cuerpo: CuerpoError = {
      error: {
        codigo: err.codigo,
        mensaje: err.message,
        ...(err.detalles !== undefined ? { detalles: err.detalles } : {}),
      },
    };
    res.status(err.statusCode).json(cuerpo);
    return;
  }

  if (esErrorDeSintaxisJson(err)) {
    res.status(400).json({
      error: {
        codigo: "JSON_INVALIDO",
        mensaje: "El cuerpo de la solicitud no es un JSON válido.",
      },
    });
    return;
  }

  console.error("Error no controlado:", err);
  res.status(500).json({
    error: {
      codigo: "ERROR_INTERNO",
      mensaje: "Error interno del servidor.",
    },
  });
}
