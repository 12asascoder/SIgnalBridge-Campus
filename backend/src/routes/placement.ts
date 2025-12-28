/**
 * Placement Cell Routes
 * Cohort analytics, early warnings, and training ROI
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { getPool, hasDatabase } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import { calculateCohortReadiness, generateEarlyWarnings, calculateTrainingROI } from '../services/placementAnalytics.js';

const router = Router();

/**
 * Get cohort readiness heatmap
 * GET /api/placement/cohort-readiness
 */
router.get('/cohort-readiness', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { batch, department, roleId } = req.query;

    if (!batch) {
      return res.status(400).json({ error: 'batch is required' });
    }

    // Get placement cell college - try database first, fallback to Firestore
    let collegeId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const pcResult = await pool.query(
          'SELECT college_id FROM placement_cells WHERE user_id = $1',
          [req.user.id]
        );
        if (pcResult.rows.length > 0) {
          collegeId = pcResult.rows[0].college_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!collegeId) {
      const db = getFirestore();
      const pcDoc = await db.collection('placement_cells')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (pcDoc.empty) {
        return res.status(404).json({ error: 'Placement cell profile not found' });
      }
      
      collegeId = pcDoc.docs[0].data().collegeId || 'unknown';
    }

    // Get all roles if roleId not specified
    const { getFirestore } = await import('../config/firebase.js');
    const db = getFirestore();
    const rolesSnapshot = roleId 
      ? await db.collection('roles').doc(roleId as string).get().then(doc => [doc])
      : await db.collection('roles').get();

    const cohorts = [];

    for (const roleDoc of rolesSnapshot.docs) {
      if (!roleDoc.exists && roleId) {
        return res.status(404).json({ error: 'Role not found' });
      }

      const roleData = roleDoc.data();
      const roleIdValue = roleDoc.id;

      try {
        const cohort = await calculateCohortReadiness(
          collegeId,
          batch as string,
          roleIdValue,
          department as string | undefined
        );
        cohorts.push(cohort);
      } catch (error) {
        console.warn(`Failed to calculate cohort for role ${roleIdValue}:`, error);
      }
    }

    res.json({ cohorts });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get early warning alerts
 * GET /api/placement/early-warnings
 */
router.get('/early-warnings', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get placement cell college - try database first, fallback to Firestore
    let collegeId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const pcResult = await pool.query(
          'SELECT college_id FROM placement_cells WHERE user_id = $1',
          [req.user.id]
        );
        if (pcResult.rows.length > 0) {
          collegeId = pcResult.rows[0].college_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!collegeId) {
      const db = getFirestore();
      const pcDoc = await db.collection('placement_cells')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (pcDoc.empty) {
        return res.status(404).json({ error: 'Placement cell profile not found' });
      }
      
      collegeId = pcDoc.docs[0].data().collegeId || 'unknown';
    }

    // Generate fresh warnings
    const alerts = await generateEarlyWarnings(collegeId);

    // Also get stored warnings
    const { getFirestore } = await import('../config/firebase.js');
    const db = getFirestore();
    const warningsRef = db.collection('early_warnings')
      .where('collegeId', '==', collegeId)
      .orderBy('timestamp', 'desc')
      .limit(50);

    const warningsSnapshot = await warningsRef.get();
    const storedWarnings = warningsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    res.json({
      alerts,
      storedWarnings,
    });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get training ROI insights
 * GET /api/placement/training-roi
 */
router.get('/training-roi', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { courseId } = req.query;

    if (!courseId) {
      return res.status(400).json({ error: 'courseId is required' });
    }

    // Get placement cell college - try database first, fallback to Firestore
    let collegeId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const pcResult = await pool.query(
          'SELECT college_id FROM placement_cells WHERE user_id = $1',
          [req.user.id]
        );
        if (pcResult.rows.length > 0) {
          collegeId = pcResult.rows[0].college_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!collegeId) {
      const db = getFirestore();
      const pcDoc = await db.collection('placement_cells')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (pcDoc.empty) {
        return res.status(404).json({ error: 'Placement cell profile not found' });
      }
      
      collegeId = pcDoc.docs[0].data().collegeId || 'unknown';
    }

    const roi = await calculateTrainingROI(courseId as string, collegeId);
    res.json({ roi });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get all courses with ROI data
 * GET /api/placement/courses-roi
 */
router.get('/courses-roi', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get placement cell college - try database first, fallback to Firestore
    let collegeId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const pcResult = await pool.query(
          'SELECT college_id FROM placement_cells WHERE user_id = $1',
          [req.user.id]
        );
        if (pcResult.rows.length > 0) {
          collegeId = pcResult.rows[0].college_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!collegeId) {
      const db = getFirestore();
      const pcDoc = await db.collection('placement_cells')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (pcDoc.empty) {
        return res.status(404).json({ error: 'Placement cell profile not found' });
      }
      
      collegeId = pcDoc.docs[0].data().collegeId || 'unknown';
    }

    const { getFirestore } = await import('../config/firebase.js');
    const db = getFirestore();
    
    // Get all courses for this college
    const coursesRef = db.collection('courses')
      .where('collegeId', '==', collegeId);
    const coursesSnapshot = await coursesRef.get();

    const rois = [];

    for (const courseDoc of coursesSnapshot.docs) {
      try {
        const roi = await calculateTrainingROI(courseDoc.id, collegeId);
        rois.push(roi);
      } catch (error) {
        console.warn(`Failed to calculate ROI for course ${courseDoc.id}:`, error);
      }
    }

    res.json({ rois });
  } catch (error: any) {
    next(error);
  }
});

export default router;

