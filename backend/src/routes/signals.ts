/**
 * Signals Routes
 * Public API for signal computation and management
 */

import { Router } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { recomputeSignals, calculateSkillSignal, getReadinessTrajectory } from '../services/signalEngine.js';
import { getFirestore } from '../config/firebase.js';

const router = Router();

/**
 * Recompute all signals for a student
 * POST /api/signals/recompute/:studentId
 */
router.post('/recompute/:studentId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { studentId } = req.params;
    
    // Verify student exists and user has permission
    if (req.user && (req.user.id === studentId || req.user.role === 'placement_cell' || req.user.role === 'recruiter')) {
      await recomputeSignals(studentId);
      res.json({ success: true, message: 'Signals recomputed' });
    } else {
      res.status(403).json({ error: 'Insufficient permissions' });
    }
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get skill signal with decay
 * GET /api/signals/skill/:studentId/:skillName
 */
router.get('/skill/:studentId/:skillName', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { studentId, skillName } = req.params;
    
    if (req.user && (req.user.id === studentId || req.user.role === 'placement_cell' || req.user.role === 'recruiter')) {
      const signal = await calculateSkillSignal(studentId, skillName);
      res.json({ signal });
    } else {
      res.status(403).json({ error: 'Insufficient permissions' });
    }
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get readiness trajectory
 * GET /api/signals/trajectory/:studentId/:roleId
 */
router.get('/trajectory/:studentId/:roleId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { studentId, roleId } = req.params;
    const days = req.query.days ? parseInt(req.query.days as string) : 90;
    
    if (req.user && (req.user.id === studentId || req.user.role === 'placement_cell' || req.user.role === 'recruiter')) {
      const trajectory = await getReadinessTrajectory(studentId, roleId, days);
      res.json({ trajectory });
    } else {
      res.status(403).json({ error: 'Insufficient permissions' });
    }
  } catch (error: any) {
    next(error);
  }
});

export default router;

