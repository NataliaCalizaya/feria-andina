/** Parámetros validados para listar productos paginados por cooperativa. */
export interface ListarProductosQuery {
  cooperativaId: number;
  pagina: number;
}

/** Proyección de producto expuesta al frontend en GET /productos. */
export interface ProductoListado {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
}

/** Respuesta exitosa de GET /productos (HTTP 200). */
export interface RespuestaProductosPaginada {
  productos: ProductoListado[];
  pagina: number;
  porPagina: number;
}

/** Abstracción mínima de consulta SQL compatible con pg.Pool y adaptador SQLite. */
export interface ConsultorDb {
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[] }>;
}
