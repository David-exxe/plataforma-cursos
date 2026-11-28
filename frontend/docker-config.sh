#!/bin/sh
# Al arrancar el contenedor:
#  1) genera config.json con la URL del gateway (el mismo build sirve para cualquier entorno);
#  2) genera las cabeceras de seguridad de Nginx, con esa URL permitida en connect-src.
set -e
API_URL="${API_URL:-http://localhost:8080}"
API_URL="${API_URL%/}"

echo "{ \"apiUrl\": \"${API_URL}\" }" > /usr/share/nginx/html/config.json

mkdir -p /etc/nginx/snippets
cat > /etc/nginx/snippets/seguridad.conf <<EOF
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' ${API_URL}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
EOF

echo "[config] apiUrl=${API_URL}"
