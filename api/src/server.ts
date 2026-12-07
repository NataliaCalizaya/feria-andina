import type { AddressInfo } from "node:net";
import { app } from "./app";

/**
 * Arranca el servidor HTTP de la API. El puerto se toma de `PORT`
 * (por defecto 3000). Para desarrollo usar `npm run start:dev`.
 */
const puertoConfigurado = Number.parseInt(process.env.PORT ?? "3000", 10);
const PUERTO =
  Number.isInteger(puertoConfigurado) && puertoConfigurado > 0
    ? puertoConfigurado
    : 3000;

const servidor = app.listen(PUERTO, () => {
  const { port } = servidor.address() as AddressInfo;
  console.log(`API de Feria Andina escuchando en http://localhost:${port}`);
});

/** Cierra el servidor de forma ordenada ante Ctrl+C o SIGTERM. */
function cerrar(senal: NodeJS.Signals): void {
  console.log(`Recibida ${senal}, cerrando servidor...`);
  servidor.close(() => process.exit(0));
}

process.on("SIGINT", cerrar);
process.on("SIGTERM", cerrar);
