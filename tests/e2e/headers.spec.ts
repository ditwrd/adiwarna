import { test, expect } from '@playwright/test';
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC_HEADERS = path.join(ROOT, 'public/_headers');

const EXPECTED_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests";

interface HeaderRule {
  pattern: string;
  headers: Array<[string, string]>;
}

function parseHeadersFile(source: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let current: HeaderRule | null = null;

  for (const rawLine of source.split(/\r?\n/)) {
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!/^\s/.test(rawLine)) {
      current = { pattern: trimmed, headers: [] };
      rules.push(current);
      continue;
    }

    if (!current) continue;
    const separator = rawLine.indexOf(':');

    if (separator < 0) continue;
    const name = rawLine.slice(0, separator).trim();
    const value = rawLine.slice(separator + 1).trim();

    if (name) current.headers.push([name, value]);
  }

  return rules;
}

function escapeRegex(value: string): string {
  return value.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

function matchesPattern(pattern: string, pathname: string): boolean {
  const regexSource = pattern.split('*').map(escapeRegex).join('.*');

  return new RegExp(`^${regexSource}$`).test(pathname);
}

function resolveHeaders(pathname: string, rules: readonly HeaderRule[]): Record<string, string> {
  const result = new Map<string, string>();

  for (const rule of rules) {
    if (!matchesPattern(rule.pattern, pathname)) continue;

    for (const [name, value] of rule.headers) {
      result.set(name.toLowerCase(), value);
    }
  }

  return Object.fromEntries(result);
}

function contentTypeFor(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.js':
      return 'text/javascript; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.webmanifest':
      return 'application/manifest+json';
    case '.json':
      return 'application/json';
    default:
      return 'application/octet-stream';
  }
}

let server: http.Server | null = null;
let baseUrl = '';
let parsedRules: HeaderRule[] = [];

test.beforeAll(async () => {
  const headerSource = await readFile(PUBLIC_HEADERS, 'utf8');
  parsedRules = parseHeadersFile(headerSource);

  const instance = http.createServer((request, response) => {
    void (async () => {
      try {
        const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
        const pathname = decodeURIComponent(requestUrl.pathname);
        const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const filePath = path.resolve(DIST, relative);
        const distPrefix = `${path.resolve(DIST)}${path.sep}`;

        if (!filePath.startsWith(distPrefix)) {
          response.statusCode = 403;
          response.end('Forbidden');

          return;
        }

        const body = await readFile(filePath);
        const headers = resolveHeaders(pathname, parsedRules);

        for (const [name, value] of Object.entries(headers)) {
          response.setHeader(name, value);
        }

        response.setHeader('Content-Type', contentTypeFor(filePath));
        response.setHeader('Content-Length', String(body.length));
        response.statusCode = 200;
        response.end(body);
      } catch {
        response.statusCode = 404;
        response.end('Not found');
      }
    })();
  });

  server = instance;

  const listening = Promise.withResolvers<void>();
  instance.listen(0, '127.0.0.1', () => listening.resolve());
  await listening.promise;
  const address = instance.address();

  if (!address || !(address instanceof Object)) {
    throw new Error('Could not determine ephemeral server port');
  }

  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (!server) return;
  const closing = Promise.withResolvers<void>();
  server.close((error) => {
    if (error) closing.reject(error);
    else closing.resolve();
  });
  await closing.promise;
});

test('static dist server applies _headers security and cache policies', async () => {
  expect(parsedRules.length).toBeGreaterThan(0);
  expect(parsedRules.map((rule) => rule.pattern)).toEqual(
    expect.arrayContaining(['/*', '/assets/*', '/', '/index.html', '/sw.js']),
  );

  const headerSource = await readFile(PUBLIC_HEADERS, 'utf8');

  for (const line of headerSource.split(/\r?\n/)) {
    if (!/^\s*Content-Security-Policy:/i.test(line)) continue;
    expect(line).not.toContain("'unsafe-inline'");
    expect(line).not.toContain("'unsafe-eval'");
  }

  expect(headerSource).not.toMatch(/^\s*Access-Control-Allow-Origin:\s*\*/im);

  const assetFiles = await readdir(path.join(DIST, 'assets'));
  const jsAsset = assetFiles.find((file) => file.endsWith('.js'));
  expect(jsAsset).toBeTruthy();

  if (!jsAsset) throw new Error('No built JS asset found in dist/assets');

  const rootResponse = await fetch(`${baseUrl}/`);
  expect(rootResponse.status).toBe(200);
  const rootHeaders = rootResponse.headers;
  const csp = rootHeaders.get('content-security-policy') ?? '';
  expect(csp).toBe(EXPECTED_CSP);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(rootHeaders.get('permissions-policy')).toBe(
    'camera=(self), microphone=(), geolocation=()',
  );
  expect(rootHeaders.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains');
  expect(rootHeaders.get('x-content-type-options')).toBe('nosniff');
  expect(rootHeaders.get('referrer-policy')).toBe('no-referrer');
  expect(rootHeaders.get('x-frame-options')).toBe('DENY');
  expect(rootHeaders.get('cross-origin-opener-policy')).toBe('same-origin');
  expect(rootHeaders.get('cross-origin-resource-policy')).toBe('same-origin');
  expect(rootHeaders.get('cache-control')).toBe('no-cache');
  expect(rootHeaders.get('access-control-allow-origin')).toBeNull();

  const indexResponse = await fetch(`${baseUrl}/index.html`);
  expect(indexResponse.status).toBe(200);
  expect(indexResponse.headers.get('cache-control')).toBe('no-cache');

  const swResponse = await fetch(`${baseUrl}/sw.js`);
  expect(swResponse.status).toBe(200);
  expect(swResponse.headers.get('cache-control')).toBe('no-cache');
  expect(swResponse.headers.get('content-security-policy')).toBe(EXPECTED_CSP);

  const assetResponse = await fetch(`${baseUrl}/assets/${jsAsset}`);
  expect(assetResponse.status).toBe(200);
  expect(assetResponse.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  expect(assetResponse.headers.get('content-security-policy')).toBe(EXPECTED_CSP);
});
