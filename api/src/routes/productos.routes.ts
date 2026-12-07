import { Router } from "express";
import { productosController } from "../controllers/productos.controller";

/** Router de Express para el recurso /productos. */
export const productosRouter = Router();

productosRouter.get("/", productosController.listar);
