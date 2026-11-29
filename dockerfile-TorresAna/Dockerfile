# CONSTRUCCION
# 1. Construir la imagen del frontend Angular
# docker build -t anatorresmartinez/gestion-academica-frontend:1.0 -f dockerfile-TorresAna/Dockerfile .
# 2. Subir la imagen a Docker Hub
# docker push anatorresmartinez/gestion-academica-frontend:1.0

# DESPLIEGUE LOCAL
# docker compose -f docker-compose-TorresAna/docker-compose-fe.yml up -d

# DESPLIEGUE EN AWS (reemplazar BACKEND_IP en docker-compose o como variable de entorno)
# docker compose -f docker-compose-TorresAna/docker-compose-fe.yml up -d

# DETENER
# docker compose -f docker-compose-TorresAna/docker-compose-fe.yml down

# ── Stage 1: Build con Node ───────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build -- --configuration production

# ── Stage 2: Servir con Nginx ─────────────────────────────────────────────────
# Versión fija para comportamiento idéntico en local (Windows/Mac) y Ubuntu/AWS
FROM nginx:1.27-alpine

COPY --from=builder /app/dist/gestion-academica-20973/browser /usr/share/nginx/html

# El entrypoint oficial de nginx:alpine procesa los archivos en /etc/nginx/templates/
# Con NGINX_ENVSUBST_FILTER=BACKEND_IP (definido en docker-compose) solo reemplaza
# ${BACKEND_IP} y deja intactas las variables propias de nginx ($host, $uri, etc.)
COPY dockerfile-TorresAna/nginx.conf /etc/nginx/templates/default.conf.template

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
