import { configureStore } from "@reduxjs/toolkit";
import { catalogoReducer } from "../catalogo/catalogoSlice";

/** Crea una instancia del store de Redux (útil tanto en la app como en pruebas aisladas). */
export function crearStore() {
  return configureStore({
    reducer: {
      catalogo: catalogoReducer,
    },
  });
}

/** Store principal de Redux Toolkit para Feria Andina. */
export const store = crearStore();

export type AppStore = ReturnType<typeof crearStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
