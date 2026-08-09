import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Functional HTTP interceptor (Angular 17+ style).
 *
 * After login, the JWT is stored in sessionStorage under the key 'token'
 * (same storage as 'userId', 'name', 'role' — matching the existing pattern
 * in login.ts). This interceptor reads it and attaches it as an
 * Authorization: Bearer header to every outgoing HttpClient request.
 *
 * Requests made before login (e.g. /auth/login, /auth/signup) carry no token
 * naturally — sessionStorage is empty at that point so the header is skipped.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = sessionStorage.getItem('token');

  if (token) {
    const authenticated = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    });
    return next(authenticated);
  }

  return next(req);
};
