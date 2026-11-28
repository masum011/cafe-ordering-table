import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
const userHtmlPath = path.join(rootDir, 'apps', 'user', 'index.html');
const adminHtmlPath = path.join(rootDir, 'apps', 'admin', 'index.html');

if (production) {
  const distDir = path.join(rootDir, 'dist');
  app.use(express.static(distDir));
  app.get('/admin', (_req, res) => res.sendFile(path.join(distDir, 'apps', 'admin', 'index.html')));
  app.get('/admin/*', (_req, res) => res.sendFile(path.join(distDir, 'apps', 'admin', 'index.html')));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'apps', 'user', 'index.html')));
} else {
  const vite = await createViteServer({
    configFile: path.join(rootDir, 'vite.config.js'),
    server: { middlewareMode: true, host },
    appType: 'custom',
  });
  app.use(vite.middlewares);
  app.get('*', async (req, res, next) => {
    try {
      const isAdmin = req.path === '/admin' || req.path.startsWith('/admin/');
      const templatePath = isAdmin ? adminHtmlPath : userHtmlPath;
      const entryPath = isAdmin ? '/apps/admin/src/main.jsx' : '/apps/user/src/main.jsx';
      const template = fs
        .readFileSync(templatePath, 'utf8')
        .replace('src="/src/main.jsx"', `src="${entryPath}"`);
      const html = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).type('html').send(html);
    } catch (error) {
      vite.ssrFixStacktrace(error);
      next(error);
    }
  });
}

app.listen(port, host, () => {
  console.log(`Café ordering app listening on http://${host}:${port}`);
});
