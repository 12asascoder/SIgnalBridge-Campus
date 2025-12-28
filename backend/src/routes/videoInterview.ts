/**
 * Video Interview Routes
 * In-platform video interviews with multi-participant support
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  createInterviewSession,
  joinInterviewSession,
  leaveInterviewSession,
  getActiveInterviewSessions,
  getInterviewSession,
  getSessionParticipants,
  updateConnectionQuality,
} from '../services/videoInterview.js';

const router = Router();

/**
 * Create interview session
 * POST /api/video-interviews
 */
router.post('/', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { workflowId, interviewScheduleId, studentId, roundNumber, interviewType } = req.body;

    if (!workflowId || !studentId) {
      return res.status(400).json({ error: 'workflowId and studentId are required' });
    }

    const session = await createInterviewSession({
      workflowId,
      interviewScheduleId,
      studentId,
      recruiterId: req.user.id,
      roundNumber: roundNumber || 1,
      interviewType: interviewType || 'video',
    });

    res.json({ session });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Join interview session
 * POST /api/video-interviews/:roomId/join
 */
router.post('/:roomId/join', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { roomId } = req.params;
    const userRole = req.user.role as 'student' | 'recruiter' | 'placement_cell';

    const result = await joinInterviewSession(roomId, req.user.id, userRole);
    res.json(result);
  } catch (error: any) {
    if (error.message === 'Interview session not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message === 'Not authorized to join this interview') {
      return res.status(403).json({ error: error.message });
    }
    next(error);
  }
});

/**
 * Leave interview session
 * POST /api/video-interviews/:roomId/leave
 */
router.post('/:roomId/leave', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { roomId } = req.params;
    await leaveInterviewSession(roomId, req.user.id);
    res.json({ success: true });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get active interview sessions for current user
 * GET /api/video-interviews/active
 */
router.get('/active', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const sessions = await getActiveInterviewSessions(req.user.id);
    res.json({ sessions });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get interview session details
 * GET /api/video-interviews/:roomId
 */
router.get('/:roomId', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { roomId } = req.params;
    const session = await getInterviewSession(roomId);
    
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found' });
    }

    // Check authorization
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const isAuthorized = 
      session.studentId === req.user.id ||
      session.recruiterId === req.user.id ||
      req.user.role === 'placement_cell';

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Not authorized to view this interview' });
    }

    res.json({ session });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get session participants
 * GET /api/video-interviews/:roomId/participants
 */
router.get('/:roomId/participants', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { roomId } = req.params;
    const participants = await getSessionParticipants(roomId);
    res.json({ participants });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Update connection quality
 * POST /api/video-interviews/:roomId/quality
 */
router.post('/:roomId/quality', requireRole(['student', 'recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { roomId } = req.params;
    const { audio, video, latency } = req.body;

    await updateConnectionQuality(roomId, req.user.id, {
      audio,
      video,
      latency,
    });

    res.json({ success: true });
  } catch (error: any) {
    next(error);
  }
});

export default router;

