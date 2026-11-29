import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const userRoot = path.resolve(rootDir, 'apps/user');
const adminRoot = path.resolve(rootDir, 'apps/admin');
const appRoots = [userRoot, adminRoot];
const workingDir = path.resolve(process.cwd());
const appRoot = appRoots.find((candidate) => candidate.toLowerCase() === workingDir.toLowerCase());
const projectRoot = appRoot || rootDir;
const appInput = appRoot ? path.resolve(appRoot, 'index.html') : null;
const appDevPort = appRoot === userRoot ? 5173 : appRoot === adminRoot ? 5174 : undefined;

export default defineConfig(() => {
  let resolvedConfig;
  return {
    root: projectRoot,
    envDir: rootDir,
    publicDir: path.resolve(rootDir, 'public'),
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        configResolved(config) {
          resolvedConfig = config;
        },
        closeBundle(error) {
          if (error || !resolvedConfig) {
            return;
          }
          const distDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          const adminRedirects = path.resolve(adminRoot, 'public/_redirects');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          const configuredRoot = path.resolve(resolvedConfig.root).replace(/\\/g, '/').toLowerCase();
          const configuredAdminRoot = path.resolve(adminRoot).replace(/\\/g, '/').toLowerCase();
          if (configuredRoot === configuredAdminRoot && fs.existsSync(adminRedirects)) {
            fs.copyFileSync(adminRedirects, path.resolve(distDir, '_redirects'));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
        '@cafe/shared': path.resolve(rootDir, 'packages/shared/src'),
      },
    },
    build: {
      rollupOptions: {
        input: appInput || {
          user: path.resolve(rootDir, 'apps/user/index.html'),
          admin: path.resolve(rootDir, 'apps/admin/index.html'),
        },
      },
    },
    server: {
      port: appDevPort,
      strictPort: Boolean(appDevPort),
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
