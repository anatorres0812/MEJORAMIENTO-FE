#!/bin/sh
# Este script ya no se utiliza.
# La inyección de la URL del backend se realiza en tiempo de ejecución
# mediante el mecanismo de templates de nginx:
#   - nginx.conf se copia como /etc/nginx/templates/default.conf.template
#   - El entrypoint oficial de nginx reemplaza ${BACKEND_IP} usando envsubst
#   - NGINX_ENVSUBST_FILTER=BACKEND_IP (en docker-compose) protege las
#     variables internas de nginx ($host, $uri, $remote_addr, etc.)
echo "[env.sh] Script obsoleto, no realiza ninguna accion."
