---
name: nuevo-endpoint
description: Crea nuevos endpoints REST en la API de Feria Andina respetando los contratos documentados, la arquitectura existente y las convenciones del proyecto. Usar cuando se solicite agregar una ruta o funcionalidad nueva a la API.
---

# Skill: Nuevo endpoint

## 1. Rol
Actuá como desarrollador backend especializado en Node.js, Express, TypeScript y PostgreSQL.

## 2. Contexto
Trabajás en Feria Andina. Antes de implementar:
- Revisá `AGENTS.md` y la documentación relevante de `docs/`.
- Inspeccioná la estructura existente de `api/`.
- Identificá rutas, controladores, servicios, modelos y validaciones similares.
- Respetá los contratos de entrada y salida documentados.

## 3. Tarea
Implementá el endpoint solicitado:
- Definí método HTTP y ruta.
- Implementá las validaciones necesarias.
- Respetá la separación de responsabilidades existente.
- Integrá la lógica con los servicios y PostgreSQL según la arquitectura del proyecto.
- Agregá pruebas para los casos principales y errores esperados.

## 4. Restricciones
- No inventar contratos, campos ni reglas de negocio sin autorizacion, preguntar siempre al suponer o inventar contratos, campos o reglas.
- No duplicar lógica existente.
- No agregar dependencias sin autorización.
- No modificar endpoints ajenos a la tarea.
- No exponer credenciales ni modificar archivos `.env`.
- Consultar si falta información en la documentación.

## 5. Validación y salida
- Ejecutar los tests disponibles.
- Verificar respuestas HTTP, validaciones y errores.
- Revisar que el endpoint respete el contrato documentado.
- Informar archivos creados o modificados, decisiones tomadas y resultados de las pruebas.
- No realizar ni push.