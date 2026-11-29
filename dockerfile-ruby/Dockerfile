# CONSTRUCCION
# 1. Construir la imagen del frontend Angular
# docker build -t ruby08/gestion-academica-frontend:1.0 -f dockerfile-ruby/Dockerfile .
# 2. Subir la imagen a Docker Hub
# docker push ruby08/gestion-academica-frontend:1.0

# DESPLIEGUE LOCAL
# docker compose -f docker-compose-ruby/docker-compose-fe.yml up -d

# DESPLIEGUE EN AWS (reemplazar BACKEND_IP y extra_hosts en el docker-compose)
# docker compose -f docker-compose-ruby/docker-compose-fe.yml up -d

# ── Stage 1: Build con Node ───────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . . 
RUN npm run build -- --configuration production

# ── Stage 2: Servir con Nginx ─────────────────────────────────────────────────
# Versión fija para evitar cambios inesperados entre builds y mayor
# compatibilidad con Ubuntu/Linux en AWS EC2
FROM nginx:1.27-alpine

COPY --from=builder /app/dist/gestion-academica-20973/browser /usr/share/nginx/html

# El entrypoint oficial de nginx:alpine procesa los archivos en /etc/nginx/templates/
# y ejecuta: envsubst "$NGINX_ENVSUBST_FILTER" < template > /etc/nginx/conf.d/default.conf
# Con NGINX_ENVSUBST_FILTER=BACKEND_IP (definido en docker-compose) solo reemplaza
# ${BACKEND_IP} y deja intactas las variables propias de nginx ($host, $uri, etc.)
COPY dockerfile-ruby/nginx.conf /etc/nginx/templates/default.conf.template

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
