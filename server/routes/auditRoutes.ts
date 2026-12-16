import { Router, Request, Response } from 'express';
import { queryAll, queryOne } from '../db.js';
import { requireAdminOrCoordinator } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAdminOrCoordinator, async (req: Request, res: Response) => {
  const { action, entity_type, search, page = '1', limit = '50' } = req.query;

  const conditions: string[] = [];
  const params: any[] = [];

  if (action) {
    conditions.push('action = ?');
    params.push(action as string);
  }

  if (entity_type) {
    conditions.push('entity_type = ?');
    params.push(entity_type as string);
  }

  if (search) {
    const q = `%${(search as string).trim()}%`;
    conditions.push('(user_name LIKE ? OR details LIKE ? OR entity_id LIKE ?)');
    params.push(q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = await queryOne<{ total: number | string }>(`SELECT COUNT(*) as total FROM audit_logs ${whereClause};`, params);
  const total = countRow ? Number(countRow.total) : 0;

  const pageNum = Math.max(1, parseInt(page as string, 10));
  const limitNum = Math.max(1, Math.min(200, parseInt(limit as string, 10)));
  const offset = (pageNum - 1) * limitNum;

  const logs = await queryAll(`
    SELECT *
    FROM audit_logs
    ${whereClause}
    ORDER BY id DESC
    LIMIT ${limitNum} OFFSET ${offset};
  `, params);

  res.json({
    success: true,
    data: logs,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    }
  });
});

export default router;
