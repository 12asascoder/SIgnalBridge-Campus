/**
 * Workflow Automation Routes
 * Interview scheduling, notifications, bulk operations
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  scheduleInterview,
  sendNotification,
  getUserNotifications,
  markNotificationRead,
  bulkScheduleInterviews,
  generateBulkOfferLetters,
} from '../services/workflowAutomation.js';

const router = Router();

/**
 * Schedule interview
 * POST /api/automation/interviews
 */
router.post('/interviews', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId, interviewType, scheduledAt, durationMinutes, interviewerId, meetingLink } = req.body;

    if (!workflowId || !interviewType || !scheduledAt || !interviewerId) {
      return res.status(400).json({ error: 'workflowId, interviewType, scheduledAt, and interviewerId are required' });
    }

    const schedule = await scheduleInterview({
      workflowId,
      interviewType,
      scheduledAt: new Date(scheduledAt),
      durationMinutes: durationMinutes || 60,
      interviewerId,
      meetingLink,
    });

    res.json({ schedule });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Bulk schedule interviews
 * POST /api/automation/interviews/bulk
 */
router.post('/interviews/bulk', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { schedules } = req.body;

    if (!schedules || !Array.isArray(schedules)) {
      return res.status(400).json({ error: 'schedules array is required' });
    }

    const results = await bulkScheduleInterviews(schedules);
    res.json({ schedules: results });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get user notifications
 * GET /api/automation/notifications
 */
router.get('/notifications', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const unreadOnly = req.query.unreadOnly === 'true';
    const limit = parseInt(req.query.limit as string) || 50;

    const notifications = await getUserNotifications(req.user.id, unreadOnly, limit);
    res.json({ notifications });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Mark notification as read
 * POST /api/automation/notifications/:notificationId/read
 */
router.post('/notifications/:notificationId/read', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { notificationId } = req.params;
    await markNotificationRead(notificationId);
    res.json({ success: true });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Generate bulk offer letters
 * POST /api/automation/offers/bulk
 */
router.post('/offers/bulk', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { workflowIds, offerTemplate } = req.body;

    if (!workflowIds || !Array.isArray(workflowIds) || !offerTemplate) {
      return res.status(400).json({ error: 'workflowIds array and offerTemplate are required' });
    }

    const results = await generateBulkOfferLetters(workflowIds, {
      ...offerTemplate,
      startDate: new Date(offerTemplate.startDate),
      expiresAt: new Date(offerTemplate.expiresAt),
    });

    res.json({ offers: results });
  } catch (error: any) {
    next(error);
  }
});

export default router;

