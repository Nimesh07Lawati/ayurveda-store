/**
 * Environment configuration.
 *
 * Every environment variable the application reads is resolved here exactly
 * once, validated, and exported as a frozen object. No other module should
 * touch `process.env` directly — that keeps the full list of knobs
 * discoverable in one place and makes misconfiguration fail at boot instead
 * of at the first request that happens to need the value.
 */
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const int = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const num = (value, fallback) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const list = (value, fallback = []) => {
  if (!value) return fallback;
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

const env = {
  nodeEnv: NODE_ENV,
  isProduction,
  isDevelopment: NODE_ENV === 'development',
  isTest: NODE_ENV === 'test',

  rootDir: ROOT_DIR,
  port: int(process.env.PORT, 4000),
  apiUrl: process.env.API_URL || `http://localhost:${int(process.env.PORT, 4000)}`,

  db: {
    connectionString: process.env.DATABASE_URL || null,
    host: process.env.PGHOST || 'localhost',
    port: int(process.env.PGPORT, 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD ?? 'postgres',
    database: process.env.PGDATABASE || 'ayurveda_store',
    ssl: bool(process.env.PGSSL) ? { rejectUnauthorized: false } : false,
    maxPoolSize: int(process.env.PG_POOL_MAX, 10),
    idleTimeoutMillis: int(process.env.PG_IDLE_TIMEOUT_MS, 30000),
    connectionTimeoutMillis: int(process.env.PG_CONNECT_TIMEOUT_MS, 10000),
  },

  auth: {
    accessSecret: process.env.JWT_ACCESS_SECRET || '',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
    refreshTokenTtlDays: int(process.env.REFRESH_TOKEN_TTL_DAYS, 30),
    bcryptRounds: int(process.env.BCRYPT_ROUNDS, 12),
    /** Cookie holding the admin CMS session token. */
    adminCookieName: 'ayur_admin_session',
    /** Cookie holding the storefront refresh token. */
    refreshCookieName: 'ayur_refresh_token',
    /** Cookie holding an anonymous visitor's cart token. */
    guestCartCookieName: 'ayur_cart_token',

    /**
     * SameSite policy for the session cookies.
     *
     * The default is 'lax', which is correct whenever the storefront and the
     * API share a registrable domain — including local development, since
     * SameSite ignores the port and so localhost:3000 -> localhost:4000 counts
     * as same-site.
     *
     * A storefront deployed on a genuinely different domain (Vercel talking to
     * Render, say) is cross-site, and 'lax' would stop the browser sending the
     * cart and refresh cookies at all. That deployment needs 'none', which
     * browsers only honour on a Secure cookie over HTTPS.
     */
    cookieSameSite: ['lax', 'strict', 'none'].includes(process.env.COOKIE_SAMESITE)
      ? process.env.COOKIE_SAMESITE
      : null,
    /** Explicit cookie domain, e.g. '.example.com' to share across subdomains. */
    cookieDomain: process.env.COOKIE_DOMAIN || null,
  },

  cors: {
    origins: list(process.env.CORS_ORIGINS, ['http://localhost:3000']),
  },
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  /**
   * Storefront cache invalidation webhook.
   *
   * Optional. When a secret is set, every CMS content write pings the Next.js
   * app so its cached pages refresh immediately instead of waiting out their
   * revalidate window.
   */
  storefront: {
    revalidateUrl:
      process.env.STOREFRONT_REVALIDATE_URL ||
      `${process.env.FRONTEND_URL || 'http://localhost:3000'}/api/revalidate`,
    revalidateSecret: process.env.REVALIDATE_SECRET || null,
  },

  uploads: {
    dir: path.isAbsolute(process.env.UPLOAD_DIR || '')
      ? process.env.UPLOAD_DIR
      : path.join(ROOT_DIR, process.env.UPLOAD_DIR || 'uploads'),
    maxBytes: int(process.env.MAX_UPLOAD_MB, 5) * 1024 * 1024,
    publicPath: '/uploads',
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/avif',
    ],
  },

  seedAdmin: {
    email: process.env.ADMIN_EMAIL || 'admin@ayurveda.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    name: process.env.ADMIN_NAME || 'Store Admin',
  },

  store: {
    currency: process.env.CURRENCY || 'NPR',
    currencySymbol: process.env.CURRENCY_SYMBOL || 'Rs.',
    taxPercent: num(process.env.TAX_PERCENT, 13),
    freeShippingThreshold: num(process.env.FREE_SHIPPING_THRESHOLD, 2000),
    shippingFlatRate: num(process.env.SHIPPING_FLAT_RATE, 150),
  },
};

/**
 * Fail fast on configuration that cannot be defaulted safely. In development
 * we only warn, so a fresh clone can boot before `.env` is filled in.
 */
export function assertEnv() {
  const problems = [];

  if (env.auth.accessSecret.length < 32) {
    problems.push('JWT_ACCESS_SECRET must be at least 32 characters.');
  }
  if (env.auth.refreshSecret.length < 32) {
    problems.push('JWT_REFRESH_SECRET must be at least 32 characters.');
  }
  if (env.auth.accessSecret === env.auth.refreshSecret) {
    problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ.');
  }
  if (isProduction && env.auth.accessSecret.startsWith('change-me')) {
    problems.push('Default JWT secrets must not be used in production.');
  }

  if (problems.length === 0) return;

  const message = `Invalid configuration:\n  - ${problems.join('\n  - ')}`;
  if (isProduction) throw new Error(message);
  console.warn(`[config] ${message}`);
}

export default Object.freeze(env);
