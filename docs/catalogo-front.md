# Documentación Frontend · Módulo de Catálogo (`web/src/catalogo/`)

## Arquitectura y responsabilidades

| Archivo | Responsabilidad |
| :--- | :--- |
| [store.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/app/store.ts) | Configura el store de Redux Toolkit (`crearStore`, `store`, `RootState`, `AppDispatch`). |
| [hooks.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/app/hooks.ts) | Exporta `useAppDispatch` y `useAppSelector` tipados sin `any`. |
| [catalogo.types.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/catalogo.types.ts) | Interfaces estrictas del dominio (`ProductoCatalogo`, `EstadoCatalogo`, `RespuestaCatalogoApi`). |
| [catalogoSlice.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/catalogoSlice.ts) | Define el slice `catalogo` y el thunk `cargarCatalogo` (`createAsyncThunk`), manejando estados `"inactivo"`, `"cargando"`, `"exito"` y `"error"`. |
| [Catalogo.tsx](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/Catalogo.tsx) | Componente contenedor que usa `useAppSelector` y `useAppDispatch`, maneja la página actual localmente y renderiza cada producto con `TarjetaProducto` (`key={producto.id}`). |
| [TarjetaProducto.tsx](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/TarjetaProducto.tsx) | Tarjeta presentacional que muestra nombre, precio determinista en pesos (`$10,50`) y stock disponible (o `«Sin stock»` cuando `stock === 0`). |

---

## Props y paginación segura en `Catalogo`

```tsx
<Catalogo cooperativaId={1} paginaInicial={1} />
```

- `cooperativaId` (`number`, obligatorio): identificador de la cooperativa a consultar.
- `paginaInicial` (`number`, opcional, por defecto `1`): se utiliza únicamente para inicializar el estado local `pagina` del componente (sanitizado para garantizar un entero `>= 1`).
- Al navegar con los botones **Anterior** y **Siguiente**, `Catalogo` actualiza su estado local (`1, 2, 3...`) y dispara `cargarCatalogo({ cooperativaId, pagina })`, evitando enviar valores inválidos (`0`, `-1`, `"abc"`) al endpoint `GET /productos`.

---

## Estilos y pruebas

- Los estilos utilizan **CSS Modules** ([Catalogo.module.css](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/Catalogo.module.css) y [TarjetaProducto.module.css](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/TarjetaProducto.module.css)) con tipado estricto declarado en [css.d.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/types/css.d.ts).
- Pruebas automatizadas en `web/src/catalogo/tests/`:
  - [TarjetaProducto.test.tsx](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/tests/TarjetaProducto.test.tsx): consultas por rol y texto con `@testing-library/react`, cubriendo producto con stock y caso `stock === 0` (`"Sin stock"`).
  - [Catalogo.test.tsx](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/tests/Catalogo.test.tsx): renderizado con Redux, `paginaInicial` opcional, paginación local y estado de error.
  - [catalogoSlice.test.ts](file:///c:/Users/natal/Documentos/Alkemy/1-%20modulo/feria-andina/web/src/catalogo/tests/catalogoSlice.test.ts): transiciones `cargando`, `exito` y `error` de `cargarCatalogo`.
