/**
 * Trust & Accountability Routes
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  getRecruiterTrustIndex,
  updateRecruiterTrustIndex,
  getStudentTrustScore,
  calculateOfferAcceptanceRate,
} from '../services/trustAccountability.js';

const router = Router();

/**
 * Get recruiter trust index
 * GET /api/trust/recruiter/:recruiterId
 */
router.get('/recruiter/:recruiterId', requireRole(['recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { recruiterId } = req.params;
    const trustIndex = await getRecruiterTrustIndex(recruiterId);
    res.json({ trustIndex });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get student trust score
 * GET /api/trust/student/:studentId
 */
router.get('/student/:studentId', requireRole(['student', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { studentId } = req.params;
    const trustScore = await getStudentTrustScore(studentId);
    res.json({ trustScore });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get current student's trust score
 * GET /api/trust/student
 */
router.get('/student', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const trustScore = await getStudentTrustScore(req.user.id);
    res.json({ trustScore });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Calculate offer acceptance rate
 * GET /api/trust/student/:studentId/acceptance-rate
 */
router.get('/student/:studentId/acceptance-rate', requireRole(['student', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { studentId } = req.params;
    const rate = await calculateOfferAcceptanceRate(studentId);
    res.json({ acceptanceRate: rate });
  } catch (error: any) {
    next(error);
  }
});

export default router;

