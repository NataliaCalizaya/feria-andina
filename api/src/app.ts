import express from "express";
import { errorHandler } from "./middlewares/errorHandler";
import { pedidosRouter } from "./routes/pedidos.routes";

/** Aplicación Express configurada con parseo JSON, rutas de pedidos y manejo uniforme de errores. */
export const app = express();

app.use(express.json());
app.use("/pedidos", pedidosRouter);
app.use(errorHandler);
