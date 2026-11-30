#!/usr/bin/env node
/**
 * Servidor de desenvolvimento sem dependencias.
 *
 * O Tennis IQ e uma aplicacao estatica de modulos ES. Modulos ES nao carregam
 * a partir de file://, por isso e necessario servir a pasta por HTTP para
 * testar localmente. Em producao (Vercel) este ficheiro nao e usado.
 *
 *   node serve.mjs            -> http://localhost:4173
 *   node serve.mjs --port 8080
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const argv = process.argv.slice(2);
const portFlag = argv.indexOf('--port');
const PORT = Number(portFlag > -1 ? argv[portFlag + 1] : process.env.PORT || 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

/** Impede que um pedido escape da pasta do projeto. */
function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = resolve(join(ROOT, normalize(decoded)));
  if (candidate !== ROOT && !candidate.startsWith(ROOT + sep)) return null;
  return candidate;
}

const server = createServer(async (req, res) => {
  const requested = req.url === '/' ? '/index.html' : req.url;
  let file = safePath(requested);
  if (!file) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    let info = await stat(file).catch(() => null);
    if (info?.isDirectory()) {
      file = join(file, 'index.html');
      info = await stat(file).catch(() => null);
    }
    if (!info) {
      // SPA fallback: o router interno trata da rota.
      file = join(ROOT, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Erro interno: ' + error.message);
  }
});

server.listen(PORT, () => {
  console.log(`Tennis IQ em http://localhost:${PORT}`);
  console.log(`Pasta servida: ${ROOT}`);
});
