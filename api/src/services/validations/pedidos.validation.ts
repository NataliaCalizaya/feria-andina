import { AppError } from "../../errors/AppError";
import type {
  CrearPedidoInput,
  DetalleError,
  ItemPedidoInput,
} from "../types/pedidos.types";

/** Cantidad máxima de ítems aceptada en un pedido para acotar el trabajo de la transacción. */
export const MAX_ITEMS_POR_PEDIDO = 50;

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function esEnteroPositivo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor > 0;
}

function esDescuentoValido(valor: unknown): valor is number {
  return (
    typeof valor === "number" &&
    Number.isFinite(valor) &&
    valor >= 0 &&
    valor <= 1
  );
}

/** Valida el cuerpo de entrada de POST /pedidos según el contrato REST aprobado. */
export function validarCrearPedido(body: unknown): CrearPedidoInput {
  if (!esObjetoPlano(body)) {
    throw new AppError(
      400,
      "DATOS_INVALIDOS",
      "El cuerpo de la solicitud debe ser un objeto JSON.",
    );
  }

  const detallesFormato: DetalleError[] = [];

  if (!esEnteroPositivo(body.cooperativaId)) {
    detallesFormato.push({
      campo: "cooperativaId",
      mensaje: "Debe ser un entero positivo.",
    });
  }

  if (!esEnteroPositivo(body.cliente_id)) {
    detallesFormato.push({
      campo: "cliente_id",
      mensaje: "Debe ser un entero positivo.",
    });
  }

  if (!Array.isArray(body.items)) {
    detallesFormato.push({
      campo: "items",
      mensaje: "Debe ser un arreglo de ítems.",
    });
  }

  if (detallesFormato.length > 0) {
    throw new AppError(
      400,
      "DATOS_INVALIDOS",
      "Los datos enviados tienen un formato inválido.",
      detallesFormato,
    );
  }

  const itemsCrudos = body.items as unknown[];
  if (itemsCrudos.length === 0) {
    throw new AppError(
      422,
      "VALIDACION_FALLIDA",
      "El pedido debe incluir al menos un ítem.",
      [{ campo: "items", mensaje: "No puede estar vacío." }],
    );
  }

  if (itemsCrudos.length > MAX_ITEMS_POR_PEDIDO) {
    throw new AppError(
      422,
      "VALIDACION_FALLIDA",
      "El pedido supera la cantidad máxima de ítems permitida.",
      [
        {
          campo: "items",
          mensaje: `Máximo ${MAX_ITEMS_POR_PEDIDO} ítems por pedido.`,
        },
      ],
    );
  }

  const detallesValidacion: DetalleError[] = [];
  const productosVistos = new Set<number>();
  const itemsValidados: ItemPedidoInput[] = [];

  itemsCrudos.forEach((itemCrudo, indice) => {
    if (!esObjetoPlano(itemCrudo)) {
      detallesValidacion.push({
        campo: `items[${indice}]`,
        mensaje: "Cada ítem debe ser un objeto.",
      });
      return;
    }

    if (!esEnteroPositivo(itemCrudo.producto_id)) {
      detallesValidacion.push({
        campo: `items[${indice}].producto_id`,
        mensaje: "Debe ser un entero positivo.",
      });
    } else if (productosVistos.has(itemCrudo.producto_id)) {
      detallesValidacion.push({
        campo: `items[${indice}].producto_id`,
        mensaje: "No se permiten productos duplicados en el mismo pedido.",
      });
    } else {
      productosVistos.add(itemCrudo.producto_id);
    }

    if (!esEnteroPositivo(itemCrudo.cantidad)) {
      detallesValidacion.push({
        campo: `items[${indice}].cantidad`,
        mensaje: "Debe ser un entero mayor a 0.",
      });
    }

    const descuento = itemCrudo.descuento ?? 0;
    if (!esDescuentoValido(descuento)) {
      detallesValidacion.push({
        campo: `items[${indice}].descuento`,
        mensaje: "Debe ser un número entre 0 y 1.",
      });
    }

    if (
      esEnteroPositivo(itemCrudo.producto_id) &&
      esEnteroPositivo(itemCrudo.cantidad) &&
      esDescuentoValido(descuento)
    ) {
      itemsValidados.push({
        producto_id: itemCrudo.producto_id,
        cantidad: itemCrudo.cantidad,
        descuento,
      });
    }
  });

  if (detallesValidacion.length > 0) {
    throw new AppError(
      422,
      "VALIDACION_FALLIDA",
      "Uno o más ítems del pedido son inválidos.",
      detallesValidacion,
    );
  }

  return {
    cooperativaId: body.cooperativaId as number,
    cliente_id: body.cliente_id as number,
    items: itemsValidados,
  };
}
