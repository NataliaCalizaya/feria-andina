# Comparativa M1 · calcularTotal

## Herramientas usadas

- **Herramienta A: GitHub Copilot.** Implementó `calcularTotal` en TypeScript, agregó tres pruebas con Vitest y, ante una segunda indicación, configuró ESLint y TypeScript estricto.
- **Herramienta B: Antigravity (agente Gemini).** Implementó la misma función y los mismos tres casos de prueba con Vitest. En el documento no se registra una configuración adicional de lint.

## Comparación

| Criterio | Herramienta A: Copilot | Herramienta B: Antigravity |
|---|---|---|
| Tiempo hasta una versión aceptable | Se informa 1 min 17 segundos para completar tres pasos de la primera tarea. Luego hubo una segunda intervención para configurar lint; la que tardo 1 min 49 segundos | 12 segundos. |
| Correcciones necesarias | Fue necesario pedirle explícitamente que configurara lint según `AGENTS.md`. Después agregó ESLint, TypeScript estricto y el script `npm run lint`. | No fue necesario pedirle nuevas implementaciones, pero tampoco informo si configuro Lint |
| Tests (¿pasan? ¿cubren casos borde?) | Pasan los 3 tests: carrito vacío, descuento con redondeo y cantidad negativa. No cubren otros valores anomalos. | Pasan los 3 tests: carrito vacío, descuento con redondeo y cantidad negativa. No cubren otros valores anomalos. |
| Fidelidad a AGENTS.md | Buena. Usó TypeScript, nombres del dominio en español y Vitest. En la segunda intervención configuró lint y TypeScript estricto. Informó que no hizo commit ni push. | Buena en la implementación mostrada: TypeScript, nombres en español, pruebas en `tests/` y sin commit ni push informado. No hay evidencia de una configuración de lint equivalente. |

## Qué acepté, qué corregí y por qué

Los agentes no me preguntaron nada sobre la implementacion porque no era un prompt tan extenso por lo que
acepté la estructura `ItemCarrito` con `precio`, `cantidad` y `descuento` opcional, así como la función `calcularTotal`, que multiplica precio por cantidad, aplica el descuento y redondea el resultado a dos decimales. En conjunto con los tres tests comunes que verifican el carrito vacío, el cálculo con descuento y el rechazo de cantidades negativas.

A Copilot le pedí una segunda tarea para completar la configuración de lint exigida por las instrucciones del proyecto. La herramienta agregó ESLint, la comprobación de TypeScript estricto y el comando `npm run lint`.

La implementacion en antigravity fue mucho mas rapida comparando los 12 segundos  con el minuto de copilot

## Un caso borde que el prompt no contemplaba

El prompt no especificaba qué debía pasar si `descuento` era mayor que `1` osea mas del 100 % o menor que `0` Entonces puede puede producir totales negativos o superiores al precio original.

Agregaria una mejora que corrija ese caso borde y los tests para esos limites, y evitar precios negativos


## Para qué tarea usaría cada herramienta

- **Copilot:** lo usaría para implementar funcionalidades pequeñas dentro del repositorio y completar tareas de configuración relacionadas con las convenciones existentes. 
- **Antigravity:** lo usaría para generar una primera implementación y hacer cambios extensos porque tengo el plan plus para estudiantes que me da mas margen con los modelos de gemini. 

**Conclusión:** ambas herramientas produjeron una implementación equivalente y los mismos tres tests pasaron. La diferencia que muestra la evidencia es que Antigravity ejecuto mas rapidamente la implementacion que copilot.
