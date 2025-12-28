/**
 * Governance Routes
 * Campus & University governance, placement policies, job approvals
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  getOrCreateUniversity,
  upsertPlacementPolicy,
  getActivePolicies,
  createJobPosting,
  reviewJobPosting,
  getPendingJobPostings,
  getVisibleJobsForStudent,
} from '../services/governance.js';
import { getPool } from '../config/database.js';

const router = Router();

/**
 * Get or create university
 * POST /api/governance/university
 */
router.post('/university', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { id, name, code } = req.body;
    if (!id || !name || !code) {
      return res.status(400).json({ error: 'id, name, and code are required' });
    }

    const university = await getOrCreateUniversity(id, name, code);
    res.json({ university });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create or update placement policy
 * POST /api/governance/policy
 */
router.post('/policy', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { universityId, policyType, policyConfig, isActive } = req.body;
    if (!universityId || !policyType || !policyConfig) {
      return res.status(400).json({ error: 'universityId, policyType, and policyConfig are required' });
    }

    const policy = await upsertPlacementPolicy({
      universityId,
      placementCellId: req.user.id,
      policyType,
      policyConfig,
      isActive: isActive !== undefined ? isActive : true,
    });

    res.json({ policy });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get active policies for a university
 * GET /api/governance/policies/:universityId
 */
router.get('/policies/:universityId', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { universityId } = req.params;
    const policies = await getActivePolicies(universityId);
    res.json({ policies });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create job posting (requires approval)
 * POST /api/governance/jobs
 */
router.post('/jobs', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { roleId, title, description, universityIds } = req.body;
    if (!roleId || !title || !description || !universityIds || !Array.isArray(universityIds)) {
      return res.status(400).json({ error: 'roleId, title, description, and universityIds array are required' });
    }

    const job = await createJobPosting({
      recruiterId: req.user.id,
      roleId,
      title,
      description,
      universityIds,
    });

    res.json({ job });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get pending job postings (placement cell view)
 * GET /api/governance/jobs/pending
 */
router.get('/jobs/pending', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get user's university
    const pool = getPool();
    const userResult = await pool.query(`
      SELECT college_id FROM placement_cells WHERE user_id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'Placement cell not found' });
    }

    const universityId = userResult.rows[0].college_id;
    const jobs = await getPendingJobPostings(universityId);
    res.json({ jobs });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Approve or reject job posting
 * POST /api/governance/jobs/:jobId/review
 */
router.post('/jobs/:jobId/review', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { jobId } = req.params;
    const { decision } = req.body;

    if (!decision || !['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'decision must be "approved" or "rejected"' });
    }

    const job = await reviewJobPosting(jobId, req.user.id, decision);
    res.json({ job });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get visible jobs for student (campus-scoped)
 * GET /api/governance/jobs/visible
 */
router.get('/jobs/visible', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get student's university
    const pool = getPool();
    const userResult = await pool.query(`
      SELECT college_id FROM students WHERE user_id = $1
    `, [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const universityId = userResult.rows[0].college_id;
    const jobs = await getVisibleJobsForStudent(req.user.id, universityId);
    res.json({ jobs });
  } catch (error: any) {
    next(error);
  }
});

export default router;

