import { useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { cargarCatalogo } from "./catalogoSlice";
import estilos from "./Catalogo.module.css";
import { TarjetaProducto } from "./TarjetaProducto";

/** Props del componente Catalogo. */
export interface CatalogoProps {
  cooperativaId: number;
  paginaInicial?: number;
}

function sanitizarPaginaInicial(valor?: number): number {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 1) {
    return 1;
  }
  return valor;
}

/**
 * Muestra el catálogo paginado de productos de una cooperativa usando Redux Toolkit
 * (`useAppSelector`, `useAppDispatch`) y renderizando cada ítem con `TarjetaProducto`.
 */
export function Catalogo({ cooperativaId, paginaInicial = 1 }: CatalogoProps) {
  const dispatch = useAppDispatch();
  const [pagina, setPagina] = useState<number>(() =>
    sanitizarPaginaInicial(paginaInicial),
  );
  const { productos, porPagina, estado, error } = useAppSelector(
    (state) => state.catalogo,
  );

  useEffect(() => {
    void dispatch(cargarCatalogo({ cooperativaId, pagina }));
  }, [dispatch, cooperativaId, pagina]);

  const estaCargando = estado === "cargando";

  return (
    <section className={estilos.contenedor} aria-label="Catálogo de productos">
      {estaCargando && (
        <p className={estilos.estado} role="status">
          Cargando catálogo...
        </p>
      )}

      {estado === "error" && (
        <p className={estilos.error} role="alert">
          {error ?? "No se pudo cargar el catálogo."}
        </p>
      )}

      {estado === "exito" && productos.length === 0 && (
        <p className={estilos.estado}>
          No hay productos disponibles para esta cooperativa.
        </p>
      )}

      {productos.length > 0 && (
        <ul className={estilos.grilla}>
          {productos.map((producto) => (
            <li key={producto.id}>
              <TarjetaProducto producto={producto} />
            </li>
          ))}
        </ul>
      )}

      <nav className={estilos.paginacion} aria-label="Paginación del catálogo">
        <button
          type="button"
          className={estilos.botonPagina}
          disabled={estaCargando || pagina <= 1}
          onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
        >
          Anterior
        </button>
        <span>Página {pagina}</span>
        <button
          type="button"
          className={estilos.botonPagina}
          disabled={estaCargando || productos.length < porPagina}
          onClick={() => setPagina((actual) => actual + 1)}
        >
          Siguiente
        </button>
      </nav>
    </section>
  );
}
