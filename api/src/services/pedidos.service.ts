import { ejecutarEnTransaccion } from "../config/db";
import { AppError } from "../errors/AppError";
import type {
  ClienteDb,
  CrearPedidoInput,
  DetalleError,
  EjecutorTransaccion,
  EstadoPedido,
  ItemPedidoCreado,
  ItemPedidoInput,
  PedidoCreado,
} from "./types/pedidos.types";

interface CooperativaFila extends Record<string, unknown> {
  id: number;
  activa: boolean;
}

interface ClienteFila extends Record<string, unknown> {
  id: number;
}

interface ProductoFila extends Record<string, unknown> {
  id: number;
  cooperativaId: number;
  nombre: string;
  unidad_medida: string;
  precio: string | number;
  stock: number;
  activo: boolean;
}

interface PedidoFila extends Record<string, unknown> {
  id: number;
  cooperativaId: number;
  cliente_id: number;
  estado: EstadoPedido;
  creado_en: Date | string;
}

interface ItemInsertadoFila extends Record<string, unknown> {
  id: number;
}

function redondearDosDecimales(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

async function verificarCooperativaActiva(
  cliente: ClienteDb,
  cooperativaId: number,
): Promise<void> {
  const resultado = await cliente.query<CooperativaFila>(
    "SELECT id, activa FROM cooperativas WHERE id = $1",
    [cooperativaId],
  );

  if (resultado.rows.length === 0) {
    throw new AppError(
      404,
      "COOPERATIVA_NO_ENCONTRADA",
      `No se encontró una cooperativa con id ${cooperativaId}.`,
    );
  }

  if (!resultado.rows[0].activa) {
    throw new AppError(
      409,
      "COOPERATIVA_INACTIVA",
      `La cooperativa con id ${cooperativaId} no está activa.`,
    );
  }
}

async function verificarClienteExistente(
  cliente: ClienteDb,
  clienteId: number,
): Promise<void> {
  const resultado = await cliente.query<ClienteFila>(
    "SELECT id FROM clientes WHERE id = $1",
    [clienteId],
  );

  if (resultado.rows.length === 0) {
    throw new AppError(
      404,
      "CLIENTE_NO_ENCONTRADO",
      `No se encontró un cliente con id ${clienteId}.`,
    );
  }
}

interface ItemValidado {
  item: ItemPedidoInput;
  producto: ProductoFila;
}

async function bloquearYValidarProductos(
  cliente: ClienteDb,
  input: CrearPedidoInput,
): Promise<ItemValidado[]> {
  const productoIds = input.items.map((item) => item.producto_id);
  const resultado = await cliente.query<ProductoFila>(
    `SELECT id, "cooperativaId", nombre, unidad_medida, precio, stock, activo
     FROM productos
     WHERE id = ANY($1)
     FOR UPDATE`,
    [productoIds],
  );

  const productosPorId = new Map<number, ProductoFila>();
  for (const fila of resultado.rows) {
    productosPorId.set(fila.id, fila);
  }

  const erroresStock: DetalleError[] = [];
  const itemsValidados: ItemValidado[] = [];

  for (const [indice, item] of input.items.entries()) {
    const producto = productosPorId.get(item.producto_id);

    if (!producto) {
      throw new AppError(
        404,
        "PRODUCTO_NO_ENCONTRADO",
        `No se encontró un producto con id ${item.producto_id}.`,
      );
    }

    if (!producto.activo) {
      throw new AppError(
        409,
        "PRODUCTO_INACTIVO",
        `El producto con id ${item.producto_id} no está activo.`,
      );
    }

    if (producto.cooperativaId !== input.cooperativaId) {
      throw new AppError(
        409,
        "PRODUCTO_OTRA_COOPERATIVA",
        `El producto ${item.producto_id} no pertenece a la cooperativa ${input.cooperativaId}.`,
      );
    }

    const stockDisponible = Number(producto.stock);
    if (stockDisponible < item.cantidad) {
      erroresStock.push({
        campo: `items[${indice}].cantidad`,
        mensaje: `Producto ${item.producto_id}: solicitado ${item.cantidad}, disponible ${stockDisponible}.`,
      });
    }

    itemsValidados.push({ item, producto });
  }

  if (erroresStock.length > 0) {
    throw new AppError(
      409,
      "STOCK_INSUFICIENTE",
      "No hay stock suficiente para completar el pedido.",
      erroresStock,
    );
  }

  return itemsValidados;
}

/** Descuenta del stock cada ítem ya validado dentro de la transacción. */
async function descontarStock(
  cliente: ClienteDb,
  items: readonly ItemPedidoInput[],
): Promise<void> {
  for (const item of items) {
    await cliente.query(
      "UPDATE productos SET stock = stock - $1 WHERE id = $2",
      [item.cantidad, item.producto_id],
    );
  }
}

/** Inserta la cabecera del pedido en estado pendiente y devuelve la fila creada. */
async function insertarPedido(
  cliente: ClienteDb,
  input: CrearPedidoInput,
): Promise<PedidoFila> {
  const resultado = await cliente.query<PedidoFila>(
    `INSERT INTO pedidos ("cooperativaId", cliente_id, estado)
     VALUES ($1, $2, 'pendiente')
     RETURNING id, "cooperativaId", cliente_id, estado, creado_en`,
    [input.cooperativaId, input.cliente_id],
  );

  return resultado.rows[0];
}

interface ItemsInsertados {
  items: ItemPedidoCreado[];
  totalSinRedondear: number;
}

/** Inserta los ítems del pedido y calcula subtotales y total sin redondear. */
async function insertarItems(
  cliente: ClienteDb,
  pedidoId: number,
  itemsValidados: readonly ItemValidado[],
): Promise<ItemsInsertados> {
  const itemsCreados: ItemPedidoCreado[] = [];
  let totalSinRedondear = 0;

  for (const { item, producto } of itemsValidados) {
    const precioUnitario = Number(producto.precio);

    const itemResult = await cliente.query<ItemInsertadoFila>(
      `INSERT INTO items_pedido (pedido_id, producto_id, cantidad, precio_unitario, descuento)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        pedidoId,
        item.producto_id,
        item.cantidad,
        precioUnitario,
        item.descuento,
      ],
    );

    const importeItem = precioUnitario * item.cantidad * (1 - item.descuento);
    totalSinRedondear += importeItem;

    itemsCreados.push({
      id: itemResult.rows[0].id,
      producto_id: item.producto_id,
      nombre: producto.nombre,
      unidad_medida: producto.unidad_medida,
      cantidad: item.cantidad,
      precio_unitario: precioUnitario,
      descuento: item.descuento,
      subtotal: redondearDosDecimales(importeItem),
    });
  }

  return { items: itemsCreados, totalSinRedondear };
}

/**
 * Crea un pedido de forma transaccional: valida cooperativa, cliente y productos,
 * verifica y descuenta el stock con bloqueo de fila, e inserta cabecera e ítems.
 */
export async function crearPedido(
  input: CrearPedidoInput,
  ejecutarTx: EjecutorTransaccion = ejecutarEnTransaccion,
): Promise<PedidoCreado> {
  return ejecutarTx(async (cliente) => {
    await verificarCooperativaActiva(cliente, input.cooperativaId);
    await verificarClienteExistente(cliente, input.cliente_id);

    const itemsValidados = await bloquearYValidarProductos(cliente, input);

    await descontarStock(cliente, input.items);
    const pedido = await insertarPedido(cliente, input);
    const { items, totalSinRedondear } = await insertarItems(
      cliente,
      pedido.id,
      itemsValidados,
    );

    const creadoEnIso =
      pedido.creado_en instanceof Date
        ? pedido.creado_en.toISOString()
        : String(pedido.creado_en);

    return {
      id: pedido.id,
      cooperativaId: pedido.cooperativaId,
      cliente_id: pedido.cliente_id,
      estado: pedido.estado,
      creado_en: creadoEnIso,
      items,
      total: redondearDosDecimales(totalSinRedondear),
    };
  });
}
