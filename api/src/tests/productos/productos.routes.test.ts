import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../../app";
import * as dbConfig from "../../config/db";
import type { ConsultorDb } from "../../services/types/productos.types";

describe("GET /productos (integración HTTP con Supertest)", () => {
  const useSqliteOriginal = process.env.USE_SQLITE;

  afterEach(() => {
    vi.restoreAllMocks();
    if (useSqliteOriginal === undefined) {
      delete process.env.USE_SQLITE;
    } else {
      process.env.USE_SQLITE = useSqliteOriginal;
    }
  });

  describe("Casos válidos", () => {
    it("responde 200 con columnas del front y consulta SQL parametrizada paginada de a 20", async () => {
      const llamadasSql: Array<{ sql: string; params: readonly unknown[] }> = [];
      const consultorMock: ConsultorDb = {
        async query<T extends Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ): Promise<{ rows: T[] }> {
          llamadasSql.push({ sql, params });
          return {
            rows: [
              {
                id: 10,
                nombre: "Quinoa orgánica",
                unidad_medida: "kg",
                precio: "10.01",
                stock: 5,
              },
            ] as unknown as T[],
          };
        },
      };

      vi.spyOn(dbConfig, "obtenerConsultorDb").mockReturnValue(consultorMock);

      const respuesta = await request(app)
        .get("/productos")
        .query({ cooperativaId: "1", pagina: "2" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        productos: [
          {
            id: 10,
            nombre: "Quinoa orgánica",
            unidad_medida: "kg",
            precio: 10.01,
            stock: 5,
          },
        ],
        pagina: 2,
        porPagina: 20,
      });

      expect(llamadasSql).toHaveLength(1);
      expect(llamadasSql[0].sql).toContain(
        "SELECT id, nombre, unidad_medida, precio, stock",
      );
      expect(llamadasSql[0].sql).toContain('WHERE "cooperativaId" = $1');
      expect(llamadasSql[0].sql).toContain("LIMIT $2 OFFSET $3");
      expect(llamadasSql[0].params).toEqual([1, 20, 20]);
    });

    it("consulta la base SQLite real cuando USE_SQLITE=true", async () => {
      process.env.USE_SQLITE = "true";

      const respuesta = await request(app)
        .get("/productos")
        .query({ cooperativaId: "1" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.pagina).toBe(1);
      expect(respuesta.body.porPagina).toBe(20);
      expect(respuesta.body.productos).toEqual([
        {
          id: 10,
          nombre: "Quinoa orgánica",
          unidad_medida: "kg",
          precio: 10.01,
          stock: 5,
        },
        {
          id: 12,
          nombre: "Miel de montaña",
          unidad_medida: "frasco",
          precio: 15,
          stock: 10,
        },
        {
          id: 15,
          nombre: "Papa andina morada",
          unidad_medida: "kg",
          precio: 8.5,
          stock: 0,
        },
      ]);
      for (const producto of respuesta.body.productos) {
        expect(Object.keys(producto).sort()).toEqual([
          "id",
          "nombre",
          "precio",
          "stock",
          "unidad_medida",
        ]);
      }
    });
  });

  describe("Casos de error 400 y manejo seguro de fallos", () => {
    it("devuelve 400 con { error } cuando falta cooperativaId", async () => {
      const spyDb = vi.spyOn(dbConfig, "obtenerConsultorDb");

      const respuesta = await request(app).get("/productos");

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toMatchObject({
        error: {
          codigo: "DATOS_INVALIDOS",
          mensaje: "Los parámetros de consulta son inválidos.",
          detalles: [
            {
              campo: "cooperativaId",
              mensaje: "El parámetro cooperativaId es obligatorio.",
            },
          ],
        },
      });
      expect(spyDb).not.toHaveBeenCalled();
    });

    it("devuelve 400 con { error } cuando cooperativaId no es un entero positivo", async () => {
      const spyDb = vi.spyOn(dbConfig, "obtenerConsultorDb");

      const respuesta = await request(app)
        .get("/productos")
        .query({ cooperativaId: "abc" });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toHaveProperty("error.codigo", "DATOS_INVALIDOS");
      expect(respuesta.body.error.detalles).toEqual([
        {
          campo: "cooperativaId",
          mensaje: "Debe ser un entero positivo.",
        },
      ]);
      expect(spyDb).not.toHaveBeenCalled();
    });

    it("devuelve 400 con { error } cuando pagina es 0 o negativa", async () => {
      const spyDb = vi.spyOn(dbConfig, "obtenerConsultorDb");

      const respuesta = await request(app)
        .get("/productos")
        .query({ cooperativaId: "1", pagina: "0" });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toHaveProperty("error.codigo", "DATOS_INVALIDOS");
      expect(respuesta.body.error.detalles).toEqual([
        {
          campo: "pagina",
          mensaje: "Debe ser un entero positivo mayor o igual a 1.",
        },
      ]);
      expect(spyDb).not.toHaveBeenCalled();
    });

    it("responde 500 sin exponer detalles internos ante un fallo de base de datos", async () => {
      const consultorConFallo: ConsultorDb = {
        async query(): Promise<{ rows: never[] }> {
          throw new Error("password authentication failed for user postgres");
        },
      };
      vi.spyOn(dbConfig, "obtenerConsultorDb").mockReturnValue(consultorConFallo);
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const respuesta = await request(app)
        .get("/productos")
        .query({ cooperativaId: "1" });

      consoleSpy.mockRestore();

      expect(respuesta.status).toBe(500);
      expect(respuesta.body).toEqual({
        error: {
          codigo: "ERROR_INTERNO",
          mensaje: "Error interno del servidor.",
        },
      });
      expect(JSON.stringify(respuesta.body)).not.toContain("postgres");
    });
  });
});
