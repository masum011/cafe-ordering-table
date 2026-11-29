const LOCAL_SHARED_ORIGIN =
  typeof window !== 'undefined' && window.location.port === '3000'
    ? window.location.origin
    : '';

function normalizeUrl(value, fallback) {
  return (value || fallback).trim().replace(/\/+$/, '');
}

export const PRODUCTION_USER_APP_URL = normalizeUrl(
  import.meta.env.VITE_PRODUCTION_USER_APP_URL,
  'https://apnatea.com'
);

export const USER_APP_URL = normalizeUrl(
  import.meta.env.PROD
    ? import.meta.env.VITE_PRODUCTION_USER_APP_URL
    : LOCAL_SHARED_ORIGIN || import.meta.env.VITE_LOCAL_USER_APP_URL,
  import.meta.env.PROD ? 'https://apnatea.com' : 'http://localhost:5173'
);

export const ADMIN_APP_URL = normalizeUrl(
  import.meta.env.PROD
    ? import.meta.env.VITE_PRODUCTION_ADMIN_APP_URL
    : LOCAL_SHARED_ORIGIN || import.meta.env.VITE_LOCAL_ADMIN_APP_URL,
  import.meta.env.PROD ? 'https://admin.apnatea.com' : 'http://localhost:5174'
);
