import { Pool } from "pg";
import type { ClienteDb } from "../services/types/pedidos.types";

/** Pool principal de conexiones PostgreSQL configurado mediante DATABASE_URL. */
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

/** Ejecuta una operación dentro de una transacción PostgreSQL (BEGIN / COMMIT / ROLLBACK). */
export async function ejecutarEnTransaccion<T>(
  operacion: (cliente: ClienteDb) => Promise<T>,
): Promise<T> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");
    const resultado = await operacion(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}
