/**
 * Onboarding & Nurturing Routes
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  createOnboardingQuest,
  completeOnboardingQuest,
  getOnboardingQuests,
  createPreJoiningInternship,
  getAvailableInternships,
  acceptPreJoiningInternship,
} from '../services/onboardingNurturing.js';

const router = Router();

/**
 * Create onboarding quest
 * POST /api/onboarding/quests
 */
router.post('/quests', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowId, questType, title, description, contentUrl, dueDate, points } = req.body;

    if (!workflowId || !questType || !title) {
      return res.status(400).json({ error: 'workflowId, questType, and title are required' });
    }

    const quest = await createOnboardingQuest({
      workflowId,
      questType,
      title,
      description: description || '',
      contentUrl,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      points: points || 0,
    });

    res.json({ quest });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get onboarding quests for a workflow
 * GET /api/onboarding/quests/:workflowId
 */
router.get('/quests/:workflowId', requireRole(['student', 'recruiter']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowId } = req.params;
    const quests = await getOnboardingQuests(workflowId);
    res.json({ quests });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Complete onboarding quest
 * POST /api/onboarding/quests/:questId/complete
 */
router.post('/quests/:questId/complete', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { questId } = req.params;
    const quest = await completeOnboardingQuest(questId);
    res.json({ quest });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create pre-joining internship
 * POST /api/onboarding/internships
 */
router.post('/internships', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get company ID
    const pool = await import('../config/database.js').then(m => m.getPool());
    const companyResult = await pool.query(`
      SELECT company_id FROM recruiters WHERE user_id = $1
    `, [req.user.id]);

    if (companyResult.rows.length === 0) {
      return res.status(404).json({ error: 'Recruiter not found' });
    }

    const { workflowId, title, description, durationWeeks, stipend, startDate, endDate } = req.body;

    if (!workflowId || !title || !durationWeeks || !stipend) {
      return res.status(400).json({ error: 'workflowId, title, durationWeeks, and stipend are required' });
    }

    const internship = await createPreJoiningInternship({
      companyId: companyResult.rows[0].company_id,
      workflowId,
      title,
      description: description || '',
      durationWeeks,
      stipend,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });

    res.json({ internship });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get available internships for student
 * GET /api/onboarding/internships
 */
router.get('/internships', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const internships = await getAvailableInternships(req.user.id);
    res.json({ internships });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Accept pre-joining internship
 * POST /api/onboarding/internships/:internshipId/accept
 */
router.post('/internships/:internshipId/accept', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { internshipId } = req.params;
    const internship = await acceptPreJoiningInternship(internshipId);
    res.json({ internship });
  } catch (error: any) {
    next(error);
  }
});

export default router;

