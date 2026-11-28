# Frontend Angular: compila con Node y sirve con Nginx.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/plataforma-cursos-web/browser /usr/share/nginx/html
# Al arrancar, escribe config.json con la URL del gateway (variable API_URL)
COPY docker-config.sh /docker-entrypoint.d/40-config.sh
RUN chmod +x /docker-entrypoint.d/40-config.sh
ENV API_URL=http://localhost:8080
EXPOSE 80
