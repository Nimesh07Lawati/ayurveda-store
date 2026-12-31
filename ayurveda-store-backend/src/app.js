/**
 * Express application assembly.
 *
 * Middleware order is load-bearing and reads top to bottom as the path a
 * request takes:
 *
 *   1. trust proxy      so req.ip is the real client behind a load balancer
 *   2. request context  attach an id used by every later log line
 *   3. helmet           security headers
 *   4. CORS             before anything that can reject, so even an error
 *                       response carries the header the browser needs
 *   5. compression      wrap responses
 *   6. body + cookies   parse the request
 *   7. logging          once the request is parseable
 *   8. static uploads   served before the API, so an image never hits a route
 *   9. routes           the application itself
 *  10. 404 + errors     the terminal handlers, which must come last
 */
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import env from './config/env.js';
import logger from './utils/logger.js';
import apiRoutes from './routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import { requestContext } from './middleware/request-context.js';
import { apiLimiter } from './middleware/rate-limit.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  // 1. Behind nginx/Heroku/Render, the client IP arrives in X-Forwarded-For.
  //    Rate limiting and audit logs are only correct if Express trusts it.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Views for the server-rendered CMS.
  app.set('view engine', 'ejs');
  app.set('views', path.join(env.rootDir, 'src', 'admin', 'views'));

  // 2.
  app.use(requestContext);

  // 3. Content-Security-Policy is configured for the CMS pages, which load
  //    only same-origin CSS/JS plus images that may come from the CDN URLs an
  //    admin pasted into a product.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", ...env.cors.origins],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      // The storefront loads product images from this origin, so the default
      // same-origin-only policy would block them.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // 4. Credentials are enabled because the refresh token and the guest cart
  //    both travel as cookies; that requires an explicit origin allow-list
  //    rather than `*`.
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests and server-to-server calls send no Origin.
        if (!origin) return callback(null, true);
        if (env.cors.origins.includes(origin)) return callback(null, true);
        logger.warn('Blocked by CORS', { origin });
        return callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
      maxAge: 86400,
    }),
  );

  // 5.
  app.use(compression());

  // 6. The 1 MB cap is generous for JSON while blocking a trivial memory DoS;
  //    file uploads bypass this and are handled by multer.
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // 7.
  morgan.token('id', (req) => req.id);
  app.use(
    morgan(
      env.isProduction
        ? ':id :method :url :status :res[content-length] - :response-time ms'
        : ':method :url :status - :response-time ms',
      { stream: { write: (line) => logger.info(line.trim()) }, skip: () => env.isTest },
    ),
  );

  // 8. Uploaded images. `immutable` is safe because filenames are content-
  //    unique: a replaced image gets a new name rather than new bytes.
  app.use(
    env.uploads.publicPath,
    express.static(env.uploads.dir, {
      maxAge: env.isProduction ? '30d' : 0,
      immutable: env.isProduction,
      index: false,
      dotfiles: 'deny',
    }),
  );

  // CMS static assets (its own stylesheet and the few bits of progressive JS).
  app.use('/admin/assets', express.static(path.join(env.rootDir, 'src', 'admin', 'public'), { index: false }));

  // 9.
  app.use('/api/v1', apiLimiter, apiRoutes);
  app.use('/admin', adminRoutes);

  // Convenience redirects.
  app.get('/', (_req, res) => res.redirect('/api/v1'));
  app.get('/health', (_req, res) => res.redirect(308, '/api/v1/health'));

  // 10.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
