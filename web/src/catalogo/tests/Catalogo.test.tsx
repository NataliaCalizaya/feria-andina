// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearStore } from "../../app/store";
import { Catalogo } from "../Catalogo";
import type { ProductoCatalogo } from "../catalogo.types";

function crearPaginaMock(cantidad: number, inicioId: number): ProductoCatalogo[] {
  return Array.from({ length: cantidad }, (_, indice) => ({
    id: inicioId + indice,
    nombre: `Producto ${inicioId + indice}`,
    unidad_medida: "kg",
    precio: 12.5,
    stock: indice === 0 ? 0 : 4,
  }));
}

describe("Catalogo", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("carga los productos con paginaInicial por defecto en 1 y permite avanzar a la página 2", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            productos: crearPaginaMock(20, 1),
            pagina: 1,
            porPagina: 20,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            productos: crearPaginaMock(2, 21),
            pagina: 2,
            porPagina: 20,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    render(
      <Provider store={crearStore()}>
        <Catalogo cooperativaId={1} />
      </Provider>,
    );

    expect(await screen.findByText("Producto 1")).toBeInTheDocument();
    expect(screen.getByText("Sin stock")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/productos?cooperativaId=1&pagina=1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        "/productos?cooperativaId=1&pagina=2",
      );
    });
    expect(await screen.findByText("Producto 21")).toBeInTheDocument();
    expect(screen.getByText("Página 2")).toBeInTheDocument();
  });

  it("muestra el mensaje de error cuando falla la consulta del catálogo", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { codigo: "DATOS_INVALIDOS", mensaje: "Parámetros inválidos." },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Provider store={crearStore()}>
        <Catalogo cooperativaId={1} paginaInicial={0} />
      </Provider>,
    );

    // Aunque paginaInicial sea 0, el componente sanitiza a 1 antes de llamar al backend
    expect(fetchMock).toHaveBeenCalledWith("/productos?cooperativaId=1&pagina=1");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Parámetros inválidos.",
    );
  });
});
