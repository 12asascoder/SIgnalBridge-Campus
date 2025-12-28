/**
 * Feedback Loop Routes
 * Interview scorecards and rejection reports
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  createInterviewScorecard,
  generateRejectionReport,
  getRejectionReport,
} from '../services/feedbackLoop.js';
import { getRecruiterWorkflows } from '../services/hiringWorkflow.js';

const router = Router();

/**
 * Create interview scorecard (required before moving to next candidate)
 * POST /api/feedback/scorecard
 */
router.post('/scorecard', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId, roundNumber, skillTags, overallRating, feedback, strengths, weaknesses, recommendation } = req.body;

    if (!workflowId || !roundNumber || !skillTags || !Array.isArray(skillTags) || skillTags.length < 3) {
      return res.status(400).json({ error: 'workflowId, roundNumber, and at least 3 skillTags are required' });
    }

    const scorecard = await createInterviewScorecard({
      workflowId,
      interviewerId: req.user.id,
      roundNumber,
      skillTags,
      overallRating: overallRating || 0,
      feedback: feedback || '',
      strengths: strengths || [],
      weaknesses: weaknesses || [],
      recommendation: recommendation || 'maybe',
    });

    res.json({ scorecard });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Generate rejection report (automated when workflow is rejected)
 * POST /api/feedback/rejection-report
 */
router.post('/rejection-report', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowId, rejectionReason } = req.body;

    if (!workflowId || !rejectionReason) {
      return res.status(400).json({ error: 'workflowId and rejectionReason are required' });
    }

    // Get workflow to find student
    const pool = await import('../config/database.js').then(m => m.getPool());
    const workflowResult = await pool.query(`
      SELECT student_id FROM hiring_workflows WHERE id = $1
    `, [workflowId]);

    if (workflowResult.rows.length === 0) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const studentId = workflowResult.rows[0].student_id;

    // Get all scorecards for this workflow
    const scorecardsResult = await pool.query(`
      SELECT * FROM interview_scorecards WHERE workflow_id = $1
    `, [workflowId]);

    const scorecards = scorecardsResult.rows.map((row: any) => ({
      id: row.id,
      workflowId: row.workflow_id,
      interviewerId: row.interviewer_id,
      roundNumber: row.round_number,
      skillTags: typeof row.skill_tags === 'string' ? JSON.parse(row.skill_tags) : row.skill_tags,
      overallRating: parseFloat(row.overall_rating),
      feedback: row.feedback,
      strengths: row.strengths || [],
      weaknesses: row.weaknesses || [],
      recommendation: row.recommendation,
      createdAt: row.created_at,
    }));

    const report = await generateRejectionReport(workflowId, studentId, rejectionReason, scorecards);
    res.json({ report });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get rejection report
 * GET /api/feedback/rejection-report/:workflowId
 */
router.get('/rejection-report/:workflowId', requireRole(['student', 'recruiter']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowId } = req.params;
    const report = await getRejectionReport(workflowId);
    
    if (!report) {
      return res.status(404).json({ error: 'Rejection report not found' });
    }

    res.json({ report });
  } catch (error: any) {
    next(error);
  }
});

export default router;

