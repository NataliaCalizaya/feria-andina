
# Feria Andina - instrucciones para agentes de IA

## Stack

- Frontend: React + TypeScript + Redux Toolkit
- Backend: Node + Express + PostgreSQL

## Comandos

- Instalar dependencias: 'npm install*
- Ejecutar tests: 'npm test'
- Revisar estilo y tipos: *npm run lint'
No asumir que existen scripts adicionales sin verificar previamente el package.json.

## Convenciones

- Usar TypeScript estricto.
- No usar any:preferir tipos explícitos.
- Usar nombres del dominio en español.
- Mantener la estructura de carpetas existente.
- Crear commits con Conventional Commits.
- Poner las pruebas en una carpeta inherente a tests/
- Utilizar buenas practicas y convenciones de código (Metodologia KISS)
- Mantener el código legible, modular y reutilizable.
- Documentar el código de manera concisa.

## No hacer

- No agregar dependencias nuevas sin avisar.
- No modificar archivos ".env *.
- No cambiar la estructura de carpetas sin justificarlo.
- No Pushear codigo al repositorio
- No realizar cambios destructivos en la base de datos ni en sus migraciones sin autorización.
- No Asumir cosas que no te pedí, ni inventar o suponer requisitos, ante cualquier duda consultar.

## Crriterios generales
- Evitar duplicar lógica y código innecesariamente.
- Priorizar soluciones simples que respeten la arquitectura actual.
- Antes de modificar código, revisar la estructura y comprender la implementación existente.
