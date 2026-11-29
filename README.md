# Gestión Académica 20973 — Frontend

Aplicación frontend desarrollada con Angular 19 y TypeScript para la gestión académica de Inicial, Primaria y Secundaria.

## Requisitos

- Node.js 22 LTS recomendado.
- npm incluido con Node.js.
- Backend Spring Boot disponible en `http://localhost:8080` para las operaciones conectadas a API.

## Instalación y ejecución local

Desde la carpeta que contiene `package.json`:

```bash
npm ci
npm start
```

La aplicación se inicia en:

```text
http://localhost:4200
```

## Verificaciones

```bash
npm run typecheck
npm run lint
npm run build
```

Para ejecutar las pruebas unitarias en un equipo con Chrome/Chromium instalado:

```bash
npm run test:ci
```

`npm ci` instala exactamente las dependencias fijadas en `package-lock.json`. No copies `node_modules` entre macOS, Windows y Linux; reinstala las dependencias en cada sistema para que npm seleccione los binarios nativos correctos.

## Configuración del backend

La URL de desarrollo está centralizada en:

- `src/app/environments/environment.ts`

Valor actual:

```ts
apiUrl: 'http://localhost:8080/api'
```

En producción se utiliza `/api` y Nginx reenvía las solicitudes al backend Spring Boot. Ajusta `BACKEND_IP` en el `docker-compose` correspondiente al entorno de despliegue. No guardes contraseñas, tokens reales ni claves privadas en archivos del frontend.

## Docker

Construcción de la imagen principal:

```bash
docker build -t gestion-academica-frontend:latest .
```

Ejecución:

```bash
docker run --rm -p 4200:80 gestion-academica-frontend:latest
```

Para los despliegues alternativos, revisa los archivos de `docker-compose-TorresAna/`, `docker-compose-ruby/`, `dockerfile-TorresAna/` y `dockerfile-ruby/`.

## Estructura principal

- `src/app/core/`: autenticación, guards, interceptores, modelos y servicios compartidos.
- `src/app/features/`: módulos funcionales y páginas de la aplicación.
- `src/app/shared/`: componentes, directivas, pipes, validadores y utilidades reutilizables.
- `src/app/environments/`: configuración de desarrollo y producción.
- `public/`: recursos estáticos utilizados por la interfaz.
- `database/`: documentación y scripts de base de datos entregados con el proyecto.

## Diseño e interfaz

Se conservan las pantallas, estilos, identidad visual, componentes, recursos gráficos, navegación y estructura funcional de la versión recibida. Las correcciones se concentran en calidad de código, manejo de sesión, accesibilidad, tipado y configuración; no se ha rediseñado la interfaz.

## Convenciones de Git

Los mensajes de commit deben estar en inglés y usar Conventional Commits con scope obligatorio:

```text
feat(auth): add secure session validation
fix(students): handle empty search results
refactor(shared): improve accessible form controls
docs(readme): document local setup
test(auth): cover expired session handling
```

Los hooks de Husky ejecutan ESLint antes del commit y Commitlint valida el mensaje.

## Alcance de verificación

El código TypeScript y ESLint deben verificarse localmente con los comandos anteriores. El build de producción y las pruebas de navegador deben ejecutarse en el equipo de entrega, con dependencias instaladas para su sistema operativo y Chrome/Chromium disponible. La nota del evaluador externo depende también de sus reglas y no puede garantizarse únicamente por preparar este ZIP.
