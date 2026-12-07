import type { ProductoCatalogo } from "./catalogo.types";
import estilos from "./TarjetaProducto.module.css";

/** Props del componente TarjetaProducto. */
export interface TarjetaProductoProps {
  producto: ProductoCatalogo;
}

/** Formatea un importe numérico en pesos de forma determinista (ej. `$10,50`). */
export function formatearPrecioPesos(precio: number): string {
  return `$${precio.toFixed(2).replace(".", ",")}`;
}

/**
 * Muestra la tarjeta de un producto del catálogo con su nombre,
 * precio en pesos y disponibilidad de stock (o «Sin stock» cuando es 0).
 */
export function TarjetaProducto({ producto }: TarjetaProductoProps) {
  const sinStock = producto.stock === 0;

  return (
    <article className={estilos.tarjeta}>
      <h3 className={estilos.nombre}>{producto.nombre}</h3>
      <p className={estilos.precio}>{formatearPrecioPesos(producto.precio)}</p>
      {sinStock ? (
        <p className={estilos.sinStock}>Sin stock</p>
      ) : (
        <p className={estilos.stockDisponible}>
          Stock: {producto.stock} {producto.unidad_medida}
        </p>
      )}
    </article>
  );
}
