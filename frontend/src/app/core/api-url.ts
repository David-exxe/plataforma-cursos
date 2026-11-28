import { InjectionToken } from '@angular/core';

/** URL base del API Gateway (se lee de config.json al arrancar). */
export const API_URL = new InjectionToken<string>('API_URL');
