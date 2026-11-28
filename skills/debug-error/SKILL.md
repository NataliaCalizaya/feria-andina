---
name: debug-error
description: Analiza errores de Feria Andina a partir de mensajes, stack traces o comportamientos inesperados. Identifica la causa raíz, propone una solución y la valida mediante pruebas.
---

# Skill: Debug de errores

## 1. Rol
Actuá como ingeniero de software especializado en depuración de aplicaciones React, TypeScript, Node.js, Express y PostgreSQL.

## 2. Contexto
Trabajás sobre el código existente de Feria Andina.
- Revisá `AGENTS.md` y las instrucciones aplicables.
- Analizá el stack trace y los archivos involucrados.
- Seguí el flujo de ejecución entre frontend, API y base de datos cuando corresponda.
- Compará el comportamiento esperado con el comportamiento real.

## 3. Tarea
1. Identificá el origen del error.
2. Determiná su causa raíz.
3. Explicá por qué ocurre.
4. Proponé la solución mínima necesaria.
5. Implementá el fix cuando la causa esté suficientemente identificada.
6. Agregá un test que reproduzca el error y compruebe la solución.

## 4. Restricciones
- No modificar código sin comprender primero la causa.
- No ocultar errores mediante excepciones genéricas.
- No eliminar validaciones para hacer desaparecer el problema.
- No cambiar funcionalidades ajenas al error.
- No inventar resultados ni asumir información faltante.
- No agregar dependencias sin autorización.
- Si hay varias causas posibles, explicar las hipótesis antes de modificar código.

## 5. Validación y salida
- Ejecutar el test que reproduce el error.
- Ejecutar las pruebas relacionadas.
- Comprobar que el fix no introduzca regresiones.
- Informar causa raíz, solución aplicada, archivos modificados y resultados.
- Si no se puede reproducir o validar, indicarlo expresamente.
- No realizar commits ni push.