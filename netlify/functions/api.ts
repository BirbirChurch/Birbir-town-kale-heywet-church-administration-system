import serverless from 'serverless-http';
import { createApiApp } from '../../server/apiApp';

let cachedHandler: ((event: Record<string, any>, context: Record<string, any>) => Promise<any>) | null = null;

function getHandler() {
  if (!cachedHandler) {
    const app = createApiApp();
    cachedHandler = serverless(app, {
      binary: (headers: Record<string, string>) => {
        const ct = String(headers['content-type'] || headers['Content-Type'] || '').toLowerCase();
        if (!ct) return false;
        if (
          ct.startsWith('text/') ||
          ct.includes('json') ||
          ct.includes('javascript') ||
          ct.includes('xml')
        ) {
          return false;
        }
        return true;
      }
    });
  }
  return cachedHandler;
}

function normalizeNetlifyApiPath(rawPath: string): string {
  if (rawPath === '/.netlify/functions/api' || rawPath === '/.netlify/functions/api/') {
    return '/api';
  }
  if (rawPath.startsWith('/.netlify/functions/api/')) {
    return `/api/${rawPath.slice('/.netlify/functions/api/'.length)}`;
  }
  return rawPath || '/';
}

export async function handler(event: Record<string, any>, context: Record<string, any>) {
  if (event && typeof event === 'object') {
    if (typeof event.path === 'string') {
      event.path = normalizeNetlifyApiPath(event.path);
    }
    if (typeof event.requestPath === 'string') {
      event.requestPath = normalizeNetlifyApiPath(event.requestPath);
    }
    if (typeof event.rawUrl === 'string') {
      try {
        const parsed = new URL(event.rawUrl);
        parsed.pathname = normalizeNetlifyApiPath(parsed.pathname);
        event.rawUrl = parsed.toString();
      } catch {
        // ignore invalid rawUrl
      }
    }
  }
  return getHandler()(event, context);
}
