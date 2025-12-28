/**
 * Career Ledger Routes
 * Immutable career timeline, resume versions
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  appendToCareerLedger,
  getCareerLedger,
  createResumeVersion,
  getResumeVersions,
} from '../services/careerLedger.js';

const router = Router();

/**
 * Get career ledger for current student
 * GET /api/career-ledger
 */
router.get('/', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const limit = parseInt(req.query.limit as string) || 100;
    const entries = await getCareerLedger(req.user.id, limit);
    res.json({ entries });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create resume version
 * POST /api/career-ledger/resume
 */
router.post('/resume', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { resumeData, createdBy } = req.body;
    if (!resumeData) {
      return res.status(400).json({ error: 'resumeData is required' });
    }

    const version = await createResumeVersion({
      studentId: req.user.id,
      resumeData,
      createdBy: createdBy || 'student',
    });

    res.json({ version });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get resume versions
 * GET /api/career-ledger/resume/versions
 */
router.get('/resume/versions', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const versions = await getResumeVersions(req.user.id);
    res.json({ versions });
  } catch (error: any) {
    next(error);
  }
});

export default router;

