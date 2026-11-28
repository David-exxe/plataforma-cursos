// Escribe public/config.json con la URL del API Gateway ANTES de compilar.
// En Render se define la variable de entorno API_URL (ej. https://cursos-gateway.onrender.com).
// Si no existe, se deja la URL local http://localhost:8080.
import { writeFileSync } from 'node:fs';

const apiUrl = (process.env.API_URL || 'http://localhost:8080').replace(/\/+$/, '');
writeFileSync(new URL('../public/config.json', import.meta.url), JSON.stringify({ apiUrl }, null, 2) + '\n');
console.log(`[config] apiUrl = ${apiUrl}`);
