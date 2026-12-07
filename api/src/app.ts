import express from "express";
import { errorHandler } from "./middlewares/errorHandler";
import { pedidosRouter } from "./routes/pedidos.routes";
import { productosRouter } from "./routes/productos.routes";

/** Aplicación Express configurada con parseo JSON, rutas de pedidos y productos y manejo uniforme de errores. */
export const app = express();

app.disable("x-powered-by");
app.use(express.json());
app.use("/pedidos", pedidosRouter);
app.use("/productos", productosRouter);
app.use(errorHandler);
