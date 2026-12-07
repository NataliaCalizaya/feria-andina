import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { ConsultorDb } from "../services/types/productos.types";

const RUTA_SCHEMA_SQLITE = path.resolve(
  process.cwd(),
  "api/src/db/schema.sqlite.sql",
);
const RUTA_SEED_SQLITE = path.resolve(
  process.cwd(),
  "api/src/db/seed.sqlite.sql",
);
const RUTA_DEFECTO_BD_SQLITE = path.resolve(
  process.cwd(),
  "api/data/feria-andina.sqlite",
);

let instanciaSqlite: DatabaseSync | null = null;

function convertirValorSql(valor: unknown): SQLInputValue {
  if (typeof valor === "boolean") {
    return valor ? 1 : 0;
  }
  if (
    valor === null ||
    typeof valor === "number" ||
    typeof valor === "bigint" ||
    typeof valor === "string"
  ) {
    return valor;
  }
  throw new Error(`Tipo de parámetro SQL no soportado en SQLite: ${typeof valor}`);
}

function adaptarSqlParaSqlite(
  sql: string,
  params: readonly unknown[],
): { sqlSqlite: string; paramsSqlite: SQLInputValue[] } {
  let sqlSinBloqueo = sql.replace(/\s+FOR\s+UPDATE\b/gi, "");

  if (/WHERE\s+id\s*=\s*ANY\(\$1\)/i.test(sqlSinBloqueo) && Array.isArray(params[0])) {
    const ids = params[0] as unknown[];
    if (ids.length === 0) {
      return {
        sqlSqlite: sqlSinBloqueo.replace(/WHERE\s+id\s*=\s*ANY\(\$1\)/i, "WHERE 1 = 0"),
        paramsSqlite: [],
      };
    }

    const marcadores = ids.map(() => "?").join(", ");
    sqlSinBloqueo = sqlSinBloqueo.replace(
      /WHERE\s+id\s*=\s*ANY\(\$1\)/i,
      `WHERE id IN (${marcadores})`,
    );
    return {
      sqlSqlite: sqlSinBloqueo,
      paramsSqlite: ids.map(convertirValorSql),
    };
  }

  const paramsOrdenados: SQLInputValue[] = [];
  const sqlSqlite = sqlSinBloqueo.replace(/\$(\d+)/g, (_coincidencia, indice) => {
    const posicion = Number(indice) - 1;
    paramsOrdenados.push(convertirValorSql(params[posicion]));
    return "?";
  });

  return { sqlSqlite, paramsSqlite: paramsOrdenados };
}

/**
 * Crea un adaptador compatible con `ConsultorDb` sobre una instancia `DatabaseSync`
 * traduciendo placeholders `$1, $2...` y cláusulas compatibles con PostgreSQL a SQLite.
 */
export function crearConsultorSqlite(db: DatabaseSync): ConsultorDb {
  return {
    async query<T extends Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<{ rows: T[] }> {
      const { sqlSqlite, paramsSqlite } = adaptarSqlParaSqlite(sql, params);
      const sentencia = db.prepare(sqlSqlite);
      const devuelveFilas = /^\s*SELECT\b|\bRETURNING\b/i.test(sqlSqlite);

      if (devuelveFilas) {
        const filas = sentencia.all(...paramsSqlite) as T[];
        return { rows: filas };
      }

      sentencia.run(...paramsSqlite);
      return { rows: [] };
    },
  };
}

/**
 * Abre (o crea) una base SQLite en `rutaArchivo` y aplica el esquema de `schema.sqlite.sql`.
 * Opcionalmente carga los datos iniciales de `seed.sqlite.sql`.
 */
export function inicializarBdSqlite(
  rutaArchivo: string = RUTA_DEFECTO_BD_SQLITE,
  cargarSeed: boolean = false,
): DatabaseSync {
  if (rutaArchivo !== ":memory:") {
    fs.mkdirSync(path.dirname(rutaArchivo), { recursive: true });
  }

  const db = new DatabaseSync(rutaArchivo, {
    enableForeignKeyConstraints: true,
  });
  const schemaSql = fs.readFileSync(RUTA_SCHEMA_SQLITE, "utf-8");
  db.exec(schemaSql);

  if (cargarSeed) {
    const seedSql = fs.readFileSync(RUTA_SEED_SQLITE, "utf-8");
    db.exec(seedSql);
  }

  return db;
}

/**
 * Devuelve una instancia singleton de SQLite lista para usar cuando `USE_SQLITE=true`.
 */
export function obtenerDbSqlite(): DatabaseSync {
  if (!instanciaSqlite) {
    const ruta = process.env.SQLITE_PATH || RUTA_DEFECTO_BD_SQLITE;
    instanciaSqlite = inicializarBdSqlite(ruta, true);
  }
  return instanciaSqlite;
}
