import { Pool } from "pg";
import type { ClienteDb } from "../services/types/pedidos.types";
import type { ConsultorDb } from "../services/types/productos.types";
import { crearConsultorSqlite, obtenerDbSqlite } from "./sqlite";

/** Pool principal de conexiones PostgreSQL configurado mediante DATABASE_URL. */
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

/** Devuelve el consultor SQL activo (SQLite si USE_SQLITE=true o PostgreSQL por defecto). */
export function obtenerConsultorDb(): ConsultorDb {
  if (process.env.USE_SQLITE === "true") {
    return crearConsultorSqlite(obtenerDbSqlite());
  }

  return {
    query<T extends Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<{ rows: T[] }> {
      return pool.query<T>(sql, params ? [...params] : undefined);
    },
  };
}

/**
 * Ejecuta una operación dentro de una transacción SQL (BEGIN / COMMIT / ROLLBACK),
 * usando SQLite cuando `USE_SQLITE=true` o PostgreSQL en caso contrario.
 */
export async function ejecutarEnTransaccion<T>(
  operacion: (cliente: ClienteDb) => Promise<T>,
): Promise<T> {
  if (process.env.USE_SQLITE === "true") {
    const dbSqlite = obtenerDbSqlite();
    const consultor = crearConsultorSqlite(dbSqlite);
    dbSqlite.exec("BEGIN");

    try {
      const resultado = await operacion(consultor);
      dbSqlite.exec("COMMIT");
      return resultado;
    } catch (error) {
      dbSqlite.exec("ROLLBACK");
      throw error;
    }
  }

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
