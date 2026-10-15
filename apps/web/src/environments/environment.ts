export const environment = {
  production: false,
  /**
   * Empty = same-origin relative `/api` (Angular proxy in local Docker).
   * Production builds inject an absolute API origin via API_BASE_URL.
   */
  apiBaseUrl: '',
};
