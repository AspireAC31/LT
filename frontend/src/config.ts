const runtime = typeof window !== 'undefined' ? window.__APP_CONFIG__ ?? {} : {};

const trimSlash = (url: string) => url.replace(/\/+$/, '');

export const config = {
  endorseApiUrl: trimSlash(runtime.endorseApiUrl || import.meta.env.VITE_ENDORSE_API_URL || 'http://localhost:3000'),
  routesApiUrl: trimSlash(runtime.routesApiUrl || import.meta.env.VITE_ROUTES_API_URL || 'http://localhost:8090'),
};
