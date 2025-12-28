/**
 * Matching Routes
 * Resume parsing and job matching APIs
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { parseResume, getLatestResume, getResumeVersions } from '../services/resumeParser.js';
import { matchStudentToJob, getStudentJobMatches, getJobCandidateMatches, getTopMatchingJobs } from '../services/jobMatcher.js';
import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';

const router = Router();

/**
 * Parse resume from text
 * POST /api/matching/parse-resume
 */
router.post('/parse-resume', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { resumeText } = req.body;
    
    if (!resumeText || typeof resumeText !== 'string') {
      return res.status(400).json({ error: 'resumeText is required' });
    }

    const studentId = req.user.id;
    const parsedResume = await parseResume(studentId, resumeText);

    res.json({
      success: true,
      resume: parsedResume,
    });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get latest parsed resume
 * GET /api/matching/resume
 */
router.get('/resume', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    const resume = await getLatestResume(studentId);

    // Return null instead of 404 to allow frontend to handle gracefully
    res.json({ resume: resume || null });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get all resume versions
 * GET /api/matching/resume/versions
 */
router.get('/resume/versions', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    const versions = await getResumeVersions(studentId);

    res.json({ versions });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Match student to a specific job
 * POST /api/matching/match-job
 */
router.post('/match-job', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { jobPostingId } = req.body;
    
    if (!jobPostingId) {
      return res.status(400).json({ error: 'jobPostingId is required' });
    }

    const studentId = req.user.id;
    
    // Get job posting details
    let jobPosting: any = null;
    
    try {
      if (hasDatabase()) {
        const pool = getPool();
        const jobResult = await pool.query(`
          SELECT 
            j.id, j.title, j.description, j.requirements, j.preferred_skills,
            j.min_experience, j.education, j.location,
            r.company_name, r.user_id as recruiter_id
          FROM job_postings j
          LEFT JOIN recruiters r ON j.recruiter_id = r.user_id
          WHERE j.id = $1
        `, [jobPostingId]);
        
        if (jobResult.rows.length > 0) {
          const row = jobResult.rows[0];
          jobPosting = {
            id: row.id,
            title: row.title,
            description: row.description,
            requirements: Array.isArray(row.requirements) ? row.requirements : (row.requirements ? [row.requirements] : []),
            preferredSkills: Array.isArray(row.preferred_skills) ? row.preferred_skills : (row.preferred_skills ? [row.preferred_skills] : []),
            minExperience: row.min_experience,
            education: row.education,
            location: row.location,
            companyName: row.company_name,
            recruiterId: row.recruiter_id,
          };
        }
      }
    } catch (dbError) {
      console.warn('Failed to fetch job from database:', dbError);
    }
    
    // Fallback to Firestore
    if (!jobPosting) {
      try {
        const db = getFirestore();
        const jobDoc = await db.collection('job_postings').doc(jobPostingId).get();
        if (jobDoc.exists) {
          const jobData = jobDoc.data();
          jobPosting = {
            id: jobDoc.id,
            title: jobData?.title || '',
            description: jobData?.description || '',
            requirements: jobData?.requirements || [],
            preferredSkills: jobData?.preferredSkills || [],
            minExperience: jobData?.minExperience,
            education: jobData?.education,
            location: jobData?.location,
            companyName: jobData?.companyName || '',
            recruiterId: jobData?.recruiterId || '',
          };
        }
      } catch (firestoreError) {
        console.warn('Failed to fetch job from Firestore:', firestoreError);
      }
    }
    
    if (!jobPosting) {
      return res.status(404).json({ error: 'Job posting not found' });
    }

    const match = await matchStudentToJob(studentId, jobPosting);

    res.json({
      success: true,
      match,
    });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get all job matches for student
 * GET /api/matching/matches
 */
router.get('/matches', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    const matches = await getStudentJobMatches(studentId);

    res.json({ matches: matches || [] });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get top matching jobs for student
 * GET /api/matching/top-jobs
 */
router.get('/top-jobs', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const studentId = req.user.id;
    const limit = parseInt(req.query.limit as string) || 10;
    const topJobs = await getTopMatchingJobs(studentId, limit);

    res.json({ jobs: topJobs || [] });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get candidate matches for a job (for recruiters)
 * GET /api/matching/job/:jobId/candidates
 */
router.get('/job/:jobId/candidates', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { jobId } = req.params;
    const matches = await getJobCandidateMatches(jobId);

    res.json({ candidates: matches });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get student resume for viewing (for recruiters and placement cell)
 * GET /api/matching/student/:studentId/resume
 */
router.get('/student/:studentId/resume', requireRole(['recruiter', 'placement_cell']), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { studentId } = req.params;
    const resume = await getLatestResume(studentId);

    if (!resume) {
      return res.status(404).json({ error: 'No resume found for this student' });
    }

    res.json({ resume });
  } catch (error: any) {
    next(error);
  }
});

export default router;

