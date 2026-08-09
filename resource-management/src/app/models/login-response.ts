export interface LoginResponse {
  id: string;
  name: string;
  role: string;   // designation string from the backend
  token?: string; // JWT — present after Phase 1 backend wiring; optional for safety
}
