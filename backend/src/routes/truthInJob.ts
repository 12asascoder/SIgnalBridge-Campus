/**
 * Truth-in-Job Engine Routes
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  calculateInHandSalary,
  upsertSalaryStructure,
  getAlumniProgressMap,
  upsertRoleDayInLife,
  getRoleDayInLife,
} from '../services/truthInJob.js';
import { getPool } from '../config/database.js';

const router = Router();

/**
 * Calculate in-hand salary
 * GET /api/truth-in-job/salary/:salaryStructureId
 */
router.get('/salary/:salaryStructureId', requireRole(['student', 'recruiter']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { salaryStructureId } = req.params;
    const calculation = await calculateInHandSalary(salaryStructureId);
    res.json({ calculation });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create or update salary structure
 * POST /api/truth-in-job/salary
 */
router.post('/salary', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { jobPostingId, baseSalary, variablePay, stockOptions, vestingSchedule, taxBracket, deductions, benefits } = req.body;
    
    if (!jobPostingId || !baseSalary) {
      return res.status(400).json({ error: 'jobPostingId and baseSalary are required' });
    }

    const structure = await upsertSalaryStructure({
      jobPostingId,
      baseSalary,
      variablePay,
      stockOptions,
      vestingSchedule,
      taxBracket,
      deductions,
      benefits,
    });

    res.json({ structure });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get alumni progress map
 * GET /api/truth-in-job/alumni/:companyId/:universityId
 */
router.get('/alumni/:companyId/:universityId', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { companyId, universityId } = req.params;
    const progress = await getAlumniProgressMap(companyId, universityId);
    res.json({ progress });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create or update role day-in-the-life
 * POST /api/truth-in-job/day-in-life
 */
router.post('/day-in-life', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { jobPostingId, videoUrl, sandboxTasks, techStack, toolsUsed, typicalDayDescription } = req.body;
    
    if (!jobPostingId) {
      return res.status(400).json({ error: 'jobPostingId is required' });
    }

    const dayInLife = await upsertRoleDayInLife({
      jobPostingId,
      videoUrl,
      sandboxTasks,
      techStack,
      toolsUsed,
      typicalDayDescription,
    });

    res.json({ dayInLife });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get role day-in-the-life
 * GET /api/truth-in-job/day-in-life/:jobPostingId
 */
router.get('/day-in-life/:jobPostingId', requireRole(['student', 'recruiter']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { jobPostingId } = req.params;
    const dayInLife = await getRoleDayInLife(jobPostingId);
    res.json({ dayInLife });
  } catch (error: any) {
    next(error);
  }
});

export default router;

