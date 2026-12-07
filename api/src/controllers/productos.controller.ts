import type { NextFunction, Request, Response } from "express";
import { listarProductosPorCooperativa } from "../services/productos.service";
import { validarListarProductosQuery } from "../services/validations/productos.validation";

/** Controlador HTTP para las operaciones de productos. */
export const productosController = {
  /** Recibe GET /productos, valida query params, consulta el catálogo y responde 200 OK. */
  async listar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filtros = validarListarProductosQuery(req.query);
      const resultado = await listarProductosPorCooperativa(filtros);
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  },
};
