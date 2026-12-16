import express, { Router, Request, Response } from 'express';
import { execute, queryOne } from '../db.js';
import { requireAdminOrCoordinator } from '../middleware/auth.js';

const router = Router();

// Specific 10MB parser only for logo upload endpoint
const logoBodyParser = express.json({ limit: '10mb' });

// Get logo
router.get('/logo', async (req: Request, res: Response) => {
  try {
    const row = await queryOne<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', ['logo_data']);
    res.json({
      success: true,
      logo: row ? row.value : null
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Update logo (Admin / Coordinator)
router.post('/logo', requireAdminOrCoordinator, logoBodyParser, async (req: Request, res: Response) => {
  try {
    const { logo } = req.body;
    if (!logo || typeof logo !== 'string') {
      res.status(400).json({ success: false, message: 'Data logo tidak boleh kosong.' });
      return;
    }

    const trimmed = logo.trim();
    // Validate that input is a valid image data URI or HTTP(S) URL
    const isImageFormat = trimmed.startsWith('data:image/') || /^https?:\/\//i.test(trimmed);
    if (!isImageFormat) {
      res.status(400).json({
        success: false,
        message: 'Format logo tidak valid. Harus berupa image data URI (PNG, JPG, WEBP, SVG) atau URL gambar yang valid.'
      });
      return;
    }

    const now = new Date().toISOString();
    await execute(
      `INSERT INTO app_settings (key, value, updated_at) 
       VALUES ('logo_data', ?, ?) 
       ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;`,
      [trimmed, now]
    );
    res.json({ success: true, message: 'Logo berhasil disimpan.' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Reset / remove custom logo (Admin / Coordinator)
router.delete('/logo', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  try {
    await execute("DELETE FROM app_settings WHERE key = 'logo_data'");
    res.json({ success: true, message: 'Logo berhasil dikembalikan ke default.' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
