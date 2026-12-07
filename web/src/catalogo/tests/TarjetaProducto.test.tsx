// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TarjetaProducto } from "../TarjetaProducto";

describe("TarjetaProducto", () => {
  afterEach(() => {
    cleanup();
  });

  it("muestra nombre, precio en pesos y stock disponible cuando hay unidades", () => {
    render(
      <TarjetaProducto
        producto={{
          id: 10,
          nombre: "Quinoa orgánica",
          unidad_medida: "kg",
          precio: 10.5,
          stock: 5,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Quinoa orgánica" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$10,50")).toBeInTheDocument();
    expect(screen.getByText("Stock: 5 kg")).toBeInTheDocument();
    expect(screen.queryByText("Sin stock")).not.toBeInTheDocument();
  });

  it("muestra «Sin stock» cuando el stock es 0", () => {
    render(
      <TarjetaProducto
        producto={{
          id: 15,
          nombre: "Papa andina morada",
          unidad_medida: "kg",
          precio: 8.5,
          stock: 0,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Papa andina morada" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$8,50")).toBeInTheDocument();
    expect(screen.getByText("Sin stock")).toBeInTheDocument();
    expect(screen.queryByText(/Stock:/)).not.toBeInTheDocument();
  });
});
