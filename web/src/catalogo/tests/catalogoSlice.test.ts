import { afterEach, describe, expect, it, vi } from "vitest";
import { crearStore } from "../../app/store";
import { cargarCatalogo } from "../catalogoSlice";

describe("catalogoSlice", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maneja los estados de carga y éxito al obtener productos", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          productos: [
            {
              id: 10,
              nombre: "Quinoa orgánica",
              unidad_medida: "kg",
              precio: 10.01,
              stock: 5,
            },
          ],
          pagina: 1,
          porPagina: 20,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const store = crearStore();
    expect(store.getState().catalogo.estado).toBe("inactivo");

    const promesa = store.dispatch(
      cargarCatalogo({ cooperativaId: 1, pagina: 1 }),
    );
    expect(store.getState().catalogo.estado).toBe("cargando");

    await promesa;
    const estadoFinal = store.getState().catalogo;
    expect(estadoFinal.estado).toBe("exito");
    expect(estadoFinal.error).toBeNull();
    expect(estadoFinal.productos).toHaveLength(1);
    expect(estadoFinal.productos[0].nombre).toBe("Quinoa orgánica");
  });

  it("maneja el estado de error cuando la API responde con error", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { mensaje: "No se pudo obtener el catálogo." },
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const store = crearStore();
    await store.dispatch(cargarCatalogo({ cooperativaId: 1 }));

    const estadoFinal = store.getState().catalogo;
    expect(estadoFinal.estado).toBe("error");
    expect(estadoFinal.error).toBe("No se pudo obtener el catálogo.");
  });
});
