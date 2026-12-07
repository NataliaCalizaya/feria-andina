import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type {
  EstadoCatalogo,
  ParametrosCargaCatalogo,
  RespuestaCatalogoApi,
} from "./catalogo.types";

const ESTADO_INICIAL: EstadoCatalogo = {
  productos: [],
  pagina: 1,
  porPagina: 20,
  estado: "inactivo",
  error: null,
};

interface ErrorApi {
  error?: {
    mensaje?: string;
  };
}

function sanitizarEnteroPositivo(valor: number | undefined, defecto: number): number {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 1) {
    return defecto;
  }
  return valor;
}

/**
 * Solicita al backend los productos paginados de una cooperativa.
 * Normaliza `pagina` para garantizar valores enteros `>= 1`.
 */
export const cargarCatalogo = createAsyncThunk<
  RespuestaCatalogoApi,
  ParametrosCargaCatalogo,
  { rejectValue: string }
>(
  "catalogo/cargarCatalogo",
  async ({ cooperativaId, pagina }, { rejectWithValue }) => {
    const cooperativaValida = sanitizarEnteroPositivo(cooperativaId, 1);
    const paginaValida = sanitizarEnteroPositivo(pagina, 1);
    const query = new URLSearchParams({
      cooperativaId: String(cooperativaValida),
      pagina: String(paginaValida),
    });

    try {
      const respuesta = await fetch(`/productos?${query.toString()}`);

      if (!respuesta.ok) {
        const cuerpo = (await respuesta.json().catch(() => null)) as ErrorApi | null;
        return rejectWithValue(
          cuerpo?.error?.mensaje ?? "No se pudo cargar el catálogo de productos.",
        );
      }

      const datos = (await respuesta.json()) as RespuestaCatalogoApi;
      return datos;
    } catch {
      return rejectWithValue("Error de conexión al cargar el catálogo.");
    }
  },
);

/** Slice de Redux Toolkit para gestionar los productos paginados del catálogo. */
const catalogoSlice = createSlice({
  name: "catalogo",
  initialState: ESTADO_INICIAL,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarCatalogo.pending, (state) => {
        state.estado = "cargando";
        state.error = null;
      })
      .addCase(cargarCatalogo.fulfilled, (state, action) => {
        state.estado = "exito";
        state.productos = action.payload.productos;
        state.pagina = action.payload.pagina;
        state.porPagina = action.payload.porPagina;
      })
      .addCase(cargarCatalogo.rejected, (state, action) => {
        state.estado = "error";
        state.error =
          action.payload ?? "Ocurrió un error al cargar el catálogo.";
      });
  },
});

export const catalogoReducer = catalogoSlice.reducer;
