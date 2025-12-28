/**
 * Hiring Workflow Routes
 * End-to-end ATS pipeline
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  applyToJob,
  updateWorkflowStatus,
  extendOffer,
  respondToOffer,
  markOfferReneged,
  getStudentWorkflows,
  getRecruiterWorkflows,
  calculateJoiningProbability,
} from '../services/hiringWorkflow.js';

const router = Router();

/**
 * Apply to a job
 * POST /api/hiring-workflows/apply
 */
router.post('/apply', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { jobPostingId } = req.body;
    if (!jobPostingId) {
      return res.status(400).json({ error: 'jobPostingId is required' });
    }

    const workflow = await applyToJob(jobPostingId, req.user.id);
    res.json({ workflow });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get student's workflows
 * GET /api/hiring-workflows/student
 */
router.get('/student', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const workflows = await getStudentWorkflows(req.user.id);
    res.json({ workflows });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get recruiter's workflows
 * GET /api/hiring-workflows/recruiter
 */
router.get('/recruiter', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const workflows = await getRecruiterWorkflows(req.user.id);
    res.json({ workflows });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Update workflow status (recruiter action)
 * POST /api/hiring-workflows/:workflowId/status
 */
router.post('/:workflowId/status', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId } = req.params;
    const { status, stage, interviewFeedback, offerDetails, joiningProbability } = req.body;

    if (!status || !stage) {
      return res.status(400).json({ error: 'status and stage are required' });
    }

    const workflow = await updateWorkflowStatus(workflowId, status, stage, {
      interviewFeedback,
      offerDetails,
      joiningProbability,
    });

    res.json({ workflow });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Extend offer
 * POST /api/hiring-workflows/:workflowId/offer
 */
router.post('/:workflowId/offer', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId } = req.params;
    const { position, salary, location, startDate, benefits, expiresAt } = req.body;

    if (!position || !salary || !location || !startDate || !expiresAt) {
      return res.status(400).json({ error: 'All offer fields are required' });
    }

    const workflow = await extendOffer(workflowId, {
      position,
      salary,
      location,
      startDate: new Date(startDate),
      benefits: benefits || [],
      expiresAt: new Date(expiresAt),
    });

    res.json({ workflow });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Respond to offer (student action)
 * POST /api/hiring-workflows/:workflowId/respond
 */
router.post('/:workflowId/respond', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId } = req.params;
    const { decision } = req.body;

    if (!decision || !['accept', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'decision must be "accept" or "reject"' });
    }

    const workflow = await respondToOffer(workflowId, decision);
    res.json({ workflow });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Calculate joining probability
 * GET /api/hiring-workflows/:workflowId/probability
 */
router.get('/:workflowId/probability', requireRole(['student', 'recruiter']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowId } = req.params;
    const probability = await calculateJoiningProbability(workflowId);
    res.json({ probability });
  } catch (error: any) {
    next(error);
  }
});

export default router;

