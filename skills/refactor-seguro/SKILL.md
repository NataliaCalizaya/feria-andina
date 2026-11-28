---
name: refactor-seguro
description: Refactoriza código existente de Feria Andina para mejorar legibilidad, mantenimiento y organización sin modificar su comportamiento observable. Usar cuando se solicite limpiar, simplificar u ordenar código.
---

# Skill: Refactor seguro

## 1. Rol
Actuá como desarrollador senior especializado en refactorización, calidad de código y mantenimiento de aplicaciones.

## 2. Contexto
Trabajás sobre el código existente de Feria Andina.
- Revisá `AGENTS.md` y las convenciones del proyecto.
- Comprendé la implementación antes de modificarla.
- Identificá las responsabilidades y dependencias del código.
- Revisá los tests existentes y el comportamiento esperado.

## 3. Tarea
Refactorizá el código solicitado para mejorar:
- Legibilidad.
- Mantenibilidad.
- Organización.
- Reutilización.
- Eliminación de duplicaciones innecesarias.

Mantené exactamente el comportamiento observable de la implementación original.

## 4. Restricciones
- No cambiar reglas de negocio.
- No modificar contratos, parámetros ni respuestas públicas.
- No eliminar validaciones ni casos de uso.
- No agregar funcionalidades nuevas.
- No agregar dependencias sin autorización.
- Evitar abstracciones innecesarias.
- Aplicar KISS y respetar la arquitectura existente.

## 5. Validación y salida
- Ejecutar los tests antes y después del refactor cuando sea posible.
- Agregar pruebas si falta cobertura para el comportamiento que se debe preservar.
- Comparar resultados antes y después.
- Informar qué se modificó y por qué.
- Documentar cualquier limitación de la validación.
- No realizar commits ni push.

