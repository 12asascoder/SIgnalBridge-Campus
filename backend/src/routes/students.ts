/**
 * Student Routes
 * Dashboard data and profile management for students
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { getReadinessTrajectory, calculateRoleReadiness } from '../services/signalEngine.js';
import { getFailureRecoveryGraph, getMisconceptionPatterns } from '../services/failureAnalysis.js';
import { getFirestore } from '../config/firebase.js';
import { getPool } from '../config/database.js';

const router = Router();

/**
 * Get student dashboard data
 * GET /api/students/dashboard
 */
router.get('/dashboard', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    
    // Initialize empty response
    let readinessData: any[] = [];
    let skillMap: Record<string, any> = {};
    let failureRecovery: any[] = [];
    let misconceptions: any[] = [];

    try {
      const db = getFirestore();
      
      // Get all roles
      try {
        const rolesSnapshot = await db.collection('roles').get();
        const roles = rolesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        }));

        // Get readiness for each role
        for (const role of roles) {
          try {
            const requiredSkills = role.requiredSkills || [];
            if (requiredSkills.length === 0) continue;

            const readiness = await calculateRoleReadiness(studentId, role.id, requiredSkills);
            const trajectory = await getReadinessTrajectory(studentId, role.id);
            
            readinessData.push({
              role: {
                id: role.id,
                name: role.name,
              },
              readiness,
              trajectory,
            });
          } catch (error) {
            console.warn(`Failed to get readiness for role ${role.id}:`, error);
          }
        }
      } catch (rolesError) {
        console.warn('Failed to fetch roles from Firestore:', rolesError);
      }

      // Get skill signals with decay
      try {
        const skillsRef = db.collection('skill_evidence')
          .where('studentId', '==', studentId);
        const skillsSnapshot = await skillsRef.get();
        
        for (const doc of skillsSnapshot.docs) {
          const evidence = doc.data();
          const skillName = evidence.skillName;
          if (!skillMap[skillName]) {
            skillMap[skillName] = {
              skillName,
              evidences: [],
            };
          }
          skillMap[skillName].evidences.push(evidence);
        }
      } catch (skillsError) {
        console.warn('Failed to fetch skill evidence from Firestore:', skillsError);
      }

      // Get failure-recovery graph
      try {
        failureRecovery = await getFailureRecoveryGraph(studentId);
      } catch (failureError) {
        console.warn('Failed to fetch failure recovery data:', failureError);
      }
      
      // Get misconception patterns
      try {
        misconceptions = await getMisconceptionPatterns(studentId);
      } catch (misconceptionError) {
        console.warn('Failed to fetch misconception patterns:', misconceptionError);
      }
    } catch (firestoreError: any) {
      console.warn('Firestore operations failed, returning empty dashboard:', firestoreError.message);
      // Continue with empty data - dashboard will show "no data" message
    }

    // Get applications and interviews
    let applications: any[] = [];
    let interviews: any[] = [];
    let portfolios: any[] = [];
    let quests: any[] = [];

    try {
      if (!hasDatabase()) {
        throw new Error('Database not available');
      }
      const pool = getPool();
      
      // Get applications
      const appsResult = await pool.query(`
        SELECT 
          w.id, w.status, w.joining_probability,
          j.title as job_title, j.description,
          r.company_name
        FROM hiring_workflows w
        LEFT JOIN job_postings j ON w.job_posting_id = j.id
        LEFT JOIN recruiters r ON w.recruiter_id = r.user_id
        WHERE w.student_id = $1
        ORDER BY w.created_at DESC
        LIMIT 10
      `, [studentId]);

      applications = appsResult.rows.map((row: any) => ({
        id: row.id,
        status: row.status,
        jobTitle: row.job_title,
        companyName: row.company_name,
        joiningProbability: parseFloat(row.joining_probability) || 0,
      }));

      // Get interview schedules
      const interviewsResult = await pool.query(`
        SELECT 
          s.id, s.room_id, s.scheduled_at, s.interview_type, s.status,
          j.title as job_title
        FROM interview_schedules s
        JOIN hiring_workflows w ON s.workflow_id = w.id
        LEFT JOIN job_postings j ON w.job_posting_id = j.id
        WHERE w.student_id = $1 AND s.status IN ('scheduled', 'in_progress')
        ORDER BY s.scheduled_at ASC
        LIMIT 10
      `, [studentId]);

      interviews = interviewsResult.rows.map((row: any) => ({
        id: row.id,
        roomId: row.room_id,
        scheduledAt: row.scheduled_at,
        interviewType: row.interview_type,
        status: row.status,
        jobTitle: row.job_title,
      }));

      // Get portfolio integrations
      const portfoliosResult = await pool.query(`
        SELECT * FROM portfolio_integrations
        WHERE student_id = $1
        ORDER BY last_synced DESC NULLS LAST
      `, [studentId]);

      portfolios = portfoliosResult.rows.map((row: any) => ({
        id: row.id,
        platform: row.platform,
        username: row.username,
        verified: row.verified,
        syncedData: row.synced_data
          ? (typeof row.synced_data === 'string' ? JSON.parse(row.synced_data) : row.synced_data)
          : {},
        lastSynced: row.last_synced,
      }));

      // Get onboarding quests
      const questsResult = await pool.query(`
        SELECT q.*, w.job_posting_id
        FROM onboarding_quests q
        JOIN hiring_workflows w ON q.workflow_id = w.id
        WHERE w.student_id = $1 AND q.completed = false
        ORDER BY q.due_date ASC NULLS LAST
        LIMIT 10
      `, [studentId]);

      quests = questsResult.rows.map((row: any) => ({
        id: row.id,
        workflowId: row.workflow_id,
        questType: row.quest_type,
        title: row.title,
        description: row.description,
        contentUrl: row.content_url,
        dueDate: row.due_date,
        completed: row.completed,
        points: row.points || 0,
      }));
    } catch (dbError) {
      console.warn('Failed to fetch additional dashboard data:', dbError);
    }

    res.json({
      readinessData,
      skillMap: Object.values(skillMap),
      failureRecovery,
      misconceptions,
      applications,
      interviews,
      portfolios,
      quests,
    });
  } catch (error: any) {
    console.error('Dashboard error:', error);
    res.status(500).json({ 
      error: 'Failed to load dashboard data',
      message: error.message 
    });
  }
});

/**
 * Get skill provenance map
 * GET /api/students/provenance
 */
router.get('/provenance', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    const db = getFirestore();
    
    const skillsRef = db.collection('skill_evidence')
      .where('studentId', '==', studentId);
    const snapshot = await skillsRef.get();
    
    const provenanceMap: Record<string, {
      skillName: string;
      sources: Record<string, {
        type: string;
        count: number;
        items: any[];
      }>;
    }> = {};

    for (const doc of snapshot.docs) {
      const evidence = doc.data();
      const skillName = evidence.skillName;
      const provenance = evidence.provenance;
      const provenanceId = evidence.provenanceId;

      if (!provenanceMap[skillName]) {
        provenanceMap[skillName] = {
          skillName,
          sources: {},
        };
      }

      const sourceKey = `${provenance}_${provenanceId || 'unknown'}`;
      if (!provenanceMap[skillName].sources[sourceKey]) {
        provenanceMap[skillName].sources[sourceKey] = {
          type: provenance,
          count: 0,
          items: [],
        };
      }

      provenanceMap[skillName].sources[sourceKey].count++;
      provenanceMap[skillName].sources[sourceKey].items.push(evidence);
    }

    res.json({
      provenanceMap: Object.values(provenanceMap),
    });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Add skill evidence
 * POST /api/students/evidence
 */
router.post('/evidence', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const {
      skillName,
      skillCategory,
      provenance,
      provenanceId,
      evidenceType,
      evidenceData,
      strength,
    } = req.body;

    if (!skillName || !provenance || !evidenceType) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const db = getFirestore();
    const evidence = {
      studentId: req.user.id,
      skillName,
      skillCategory: skillCategory || 'general',
      provenance,
      provenanceId,
      evidenceType,
      evidenceData: evidenceData || {},
      timestamp: new Date(),
      strength: Math.max(0, Math.min(1, strength || 0.5)),
      verified: false,
    };

    await db.collection('skill_evidence').add(evidence);

    // Recompute signals
    const { recomputeSignals } = await import('../services/signalEngine.js');
    await recomputeSignals(req.user.id);

    res.json({ success: true, evidence });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Upload resume
 * POST /api/students/resume
 */
router.post('/resume', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // In production, use multer or similar for file uploads
    // For now, we'll accept resume data as JSON
    const { resumeData } = req.body;

    if (!resumeData) {
      return res.status(400).json({ error: 'resumeData is required' });
    }

    const pool = getPool();
    const db = getFirestore();

    // Get current version number
    let versionNumber = 1;
    try {
      if (hasDatabase()) {
        const versionResult = await pool.query(`
          SELECT MAX(version_number) as max_version
          FROM resume_versions
          WHERE student_id = $1
        `, [req.user.id]);
        versionNumber = (versionResult.rows[0]?.max_version || 0) + 1;
      }
    } catch (dbError) {
      console.warn('Failed to get version number:', dbError);
    }

    const resumeId = `resume_${Date.now()}`;

    // Store in Firestore
    try {
      await db.collection('resume_versions').doc(resumeId).set({
        id: resumeId,
        studentId: req.user.id,
        versionNumber,
        resumeData,
        createdAt: new Date(),
      }, { merge: true });
    } catch (firestoreError) {
      console.warn('Failed to store resume in Firestore:', firestoreError);
    }

    // Store in PostgreSQL
    if (hasDatabase()) {
      try {
        await pool.query(`
          INSERT INTO resume_versions (
            id, student_id, version_number, resume_data, created_at
          )
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO NOTHING
        `, [
          resumeId,
          req.user.id,
          versionNumber,
          JSON.stringify(resumeData),
        ]);
      } catch (dbError) {
        console.warn('Failed to store resume in PostgreSQL:', dbError);
      }
    }

    res.json({ success: true, resumeId, versionNumber });
  } catch (error: any) {
    next(error);
  }
});

export default router;

