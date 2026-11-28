import { Router } from "express";
import { pedidosController } from "../controllers/pedidos.controller";

/** Router de Express para el recurso /pedidos. */
export const pedidosRouter = Router();

pedidosRouter.post("/", pedidosController.crear);
