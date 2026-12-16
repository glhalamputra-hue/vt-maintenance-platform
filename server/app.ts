import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { authMiddleware } from './middleware/auth.js';
import authRoutes from './routes/authRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import masterRoutes from './routes/masterRoutes.js';
import userRoutes from './routes/userRoutes.js';
import exportRoutes from './routes/exportRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import partReplacementRoutes from './routes/partReplacementRoutes.js';
import categoryAnalyticsRoutes from './routes/categoryAnalyticsRoutes.js';
import pmRoutes from './routes/pmRoutes.js';
import vendorKpiRoutes from './routes/vendorKpiRoutes.js';
import { runMigrations, ensureSchemaReady, queryOne } from './db.js';
import { seedDatabase } from './seed.js';
import { backfillCallCenterPartReplacements } from './services/partSyncService.js';

let backgroundInitStarted = false;
function triggerBackgroundInit() {
  if (backgroundInitStarted) return;
  backgroundInitStarted = true;
  runMigrations()
    .then(() => seedDatabase())
    .then(() => backfillCallCenterPartReplacements())
    .catch((err: any) => {
      backgroundInitStarted = false;
      console.warn('DB init notice:', err?.message || err);
    });
}

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Security Headers via Helmet
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false
  }));

  // Safe request limits (allow up to 10MB for custom logo uploads)
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Attach auth middleware
  app.use(authMiddleware);

  // Ensure required schema tables/columns exist before serving API routes (critical on hosted cold starts)
  app.use(async (req, res, next) => {
    if (req.path === '/api/health' || req.path === '/health') {
      return next();
    }
    try {
      await ensureSchemaReady();
    } catch (err: any) {
      console.warn('Schema readiness notice:', err?.message || err);
    }
    triggerBackgroundInit();
    next();
  });

  // Mount API routes (supports both with and without /api prefix for Vercel serverless rewrites)
  app.use('/api/auth', authRoutes);
  app.use('/auth', authRoutes);

  app.use('/api/tickets', ticketRoutes);
  app.use('/tickets', ticketRoutes);

  app.use('/api/dashboard', dashboardRoutes);
  app.use('/dashboard', dashboardRoutes);

  app.use('/api/master', masterRoutes);
  app.use('/master', masterRoutes);

  app.use('/api/users', userRoutes);
  app.use('/users', userRoutes);

  app.use('/api/export', exportRoutes);
  app.use('/export', exportRoutes);

  app.use('/api/audit-logs', auditRoutes);
  app.use('/audit-logs', auditRoutes);

  app.use('/api/settings', settingsRoutes);
  app.use('/settings', settingsRoutes);

  app.use('/api/part-replacements', partReplacementRoutes);
  app.use('/part-replacements', partReplacementRoutes);

  app.use('/api/category-analytics', categoryAnalyticsRoutes);
  app.use('/category-analytics', categoryAnalyticsRoutes);

  app.use('/api/pm', pmRoutes);
  app.use('/pm', pmRoutes);

  app.use('/api/vendor-kpi', vendorKpiRoutes);
  app.use('/vendor-kpi', vendorKpiRoutes);

  // Protected seed endpoint (requires Admin authentication unless ALLOW_PUBLIC_SEED=true in local dev)
  app.all(['/api/seed', '/seed', '/api/settings/seed-database'], async (req, res) => {
    const allowPublicSeed = process.env.ALLOW_PUBLIC_SEED === 'true' && process.env.NODE_ENV !== 'production';
    const isAdmin = req.user?.role?.toLowerCase() === 'admin';
    if (!allowPublicSeed && !isAdmin) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak. Inisialisasi data demo hanya dapat dilakukan oleh Admin.'
      });
      return;
    }

    try {
      const resetRequested = req.query.reset === 'true' || req.body?.reset === true;
      await runMigrations();
      await seedDatabase(true, resetRequested);
      await backfillCallCenterPartReplacements();
      const ticketCount = await queryOne<{ c: number | string }>('SELECT count(*) as c FROM tickets');
      const unitCount = await queryOne<{ c: number | string }>('SELECT count(*) as c FROM units');
      const userCount = await queryOne<{ c: number | string }>('SELECT count(*) as c FROM users');
      res.json({
        success: true,
        message: 'Database demo Grand Indonesia berhasil diisi dengan data dummy lengkap!',
        counts: {
          tickets: Number(ticketCount?.c || 0),
          units: Number(unitCount?.c || 0),
          users: Number(userCount?.c || 0)
        }
      });
    } catch (err: any) {
      console.error('Seed endpoint error:', err);
      res.status(500).json({ success: false, message: 'Gagal inisialisasi database demo.' });
    }
  });

  // Health check endpoint
  app.get(['/api/health', '/health'], (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Global error handler to catch unexpected route errors
  app.use((err: any, req: any, res: any, next: any) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ success: false, message: err?.message || 'Terjadi kesalahan pada server.' });
  });

  return app;
}

export const app = createApp();
export default app;
