import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './services/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    // withFetch keeps the existing Fetch-API behaviour.
    // withInterceptors registers the JWT Bearer interceptor globally — every
    // service (auth, project, employee) gets the header without individual changes.
    provideHttpClient(withFetch(), withInterceptors([authInterceptor]))
  ]
};
