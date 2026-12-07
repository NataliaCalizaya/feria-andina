/** Producto listado en el catálogo de una cooperativa (coincide con GET /productos). */
export interface ProductoCatalogo {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
}

/** Estados posibles de carga del catálogo. */
export type EstadoCargaCatalogo = "inactivo" | "cargando" | "exito" | "error";

/** Parámetros para solicitar una página del catálogo al backend. */
export interface ParametrosCargaCatalogo {
  cooperativaId: number;
  pagina?: number;
}

/** Respuesta esperada de GET /productos. */
export interface RespuestaCatalogoApi {
  productos: ProductoCatalogo[];
  pagina: number;
  porPagina: number;
}

/** Estado del slice de catálogo en Redux. */
export interface EstadoCatalogo {
  productos: ProductoCatalogo[];
  pagina: number;
  porPagina: number;
  estado: EstadoCargaCatalogo;
  error: string | null;
}
