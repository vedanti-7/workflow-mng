export interface LoginResponse {
  id: string;
  name: string;
  role: string;
  token?: string;
  organizationId?: string;
}
