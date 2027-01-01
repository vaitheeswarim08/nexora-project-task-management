import http from 'http';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer as createViteServer } from 'vite';
import { env } from './server/config/env.ts';
import { connectDatabase } from './server/config/db.ts';
import { initSocket } from './server/socket.ts';
import apiRouter from './server/routes/api.ts';

async function startServer() {
  await connectDatabase();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Scoped CORS for authenticated endpoints
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.length === 0 || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', apiRouter);

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use('/nexora-project-task-management', express.static(distPath));
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  // Centralized error fallback
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[NEXORA SERVER]', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(`[NEXORA] Server listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[NEXORA] Fatal startup error:', err);
  process.exit(1);
});
