# Frontend Angular — Academia+

```bash
npm install
npm start          # http://localhost:4200  (usa el gateway de public/config.json)
```

- La URL del API Gateway se lee de `public/config.json` al arrancar. Para cambiarla en un build:
  `API_URL=https://tu-gateway.onrender.com npm run build` (lo hace `scripts/generar-config.mjs`).
- Build de produccion: `npm run build` → `dist/plataforma-cursos-web/browser`.
