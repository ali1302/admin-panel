export const AUTH_TOKEN_KEY = 'fmb_admin_access_token'

export function getAdminAccessToken(): string | null {
  return sessionStorage.getItem(AUTH_TOKEN_KEY) ?? localStorage.getItem(AUTH_TOKEN_KEY)
}
