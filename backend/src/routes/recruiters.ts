/**
 * Recruiter Routes
 * Candidate search, comparison, and counterfactual insights
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import { getPool, hasDatabase } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import { calculateRoleReadiness, getReadinessTrajectory } from '../services/signalEngine.js';
import { runHiringSimulation, getBiasMetrics } from '../services/counterfactualSimulator.js';
import { getFailureRecoveryGraph } from '../services/failureAnalysis.js';
import { calculateSkillGraphMatch } from '../services/skillGraph.js';
import { SearchCandidatesRequest, CandidateComparison } from '../../../shared/types/index.js';

const router = Router();

/**
 * Search candidates by capability
 * POST /api/recruiters/search
 */
router.post('/search', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const searchParams: SearchCandidatesRequest = req.body;
    const { roleId, minReadiness, maxVolatility, requiredSkills, excludeColleges, excludeCgpa, skillBasedFilter, limit = 50, offset = 0 } = searchParams;

    if (!roleId) {
      return res.status(400).json({ error: 'roleId is required' });
    }

    const db = getFirestore();

    // Get role requirements
    const roleDoc = await db.collection('roles').doc(roleId).get();
    if (!roleDoc.exists) {
      return res.status(404).json({ error: 'Role not found' });
    }
    const roleData = roleDoc.data();
    const roleRequiredSkills = requiredSkills || roleData?.requiredSkills || [];

    // Get all students (with optional filters) - try database first, fallback to Firestore
    let allStudents: any[] = [];
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        let query = 'SELECT s.user_id, s.college_id, s.college_name, s.cgpa, s.batch, s.department, u.name, u.email FROM students s JOIN users u ON s.user_id = u.id WHERE 1=1';
        const params: any[] = [];
        let paramCount = 1;

        if (excludeColleges && excludeColleges.length > 0) {
          query += ` AND s.college_name != ALL($${paramCount})`;
          params.push(excludeColleges);
          paramCount++;
        }

        const studentsResult = await pool.query(query, params);
        allStudents = studentsResult.rows;
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
        // Fall through to Firestore
      }
    }
    
    // Fallback to Firestore if database unavailable
    if (allStudents.length === 0) {
      try {
        const studentsSnapshot = await db.collection('users')
          .where('role', '==', 'student')
          .get();
        
        for (const doc of studentsSnapshot.docs) {
          const userData = doc.data();
          const studentData = await db.collection('students')
            .where('userId', '==', doc.id)
            .limit(1)
            .get();
          
          if (!studentData.empty) {
            const student = studentData.docs[0].data();
            // Apply excludeColleges filter if needed
            if (excludeColleges && excludeColleges.includes(student.collegeName)) {
              continue;
            }
            allStudents.push({
              user_id: doc.id,
              college_id: student.collegeId || 'unknown',
              college_name: student.collegeName || 'Unknown',
              cgpa: student.cgpa || null,
              batch: student.batch || '2024',
              department: student.department || '',
              name: userData.name || '',
              email: userData.email || '',
            });
          }
        }
      } catch (firestoreError) {
        console.warn('Firestore query failed:', firestoreError);
        return res.status(500).json({ error: 'Failed to fetch students' });
      }
    }

    // Calculate readiness for each student
    const candidates: CandidateComparison[] = [];

    for (const student of allStudents) {
      try {
        // Use skill graph matching if skill-based filter is enabled
        let skillMatches: any[] = [];
        if (skillBasedFilter) {
          skillMatches = await calculateSkillGraphMatch(student.user_id, roleRequiredSkills);
          // Filter by proven proficiency (e.g., totalWeight > 0.7)
          const avgMatchScore = skillMatches.reduce((sum, m) => sum + m.totalWeight, 0) / skillMatches.length;
          if (avgMatchScore < 0.7) {
            continue; // Skip if not proven proficient
          }
        }

        const readiness = await calculateRoleReadiness(student.user_id, roleId, roleRequiredSkills);
        
        // Apply filters
        if (minReadiness !== undefined && readiness.readinessScore < minReadiness) {
          continue;
        }
        if (maxVolatility !== undefined && readiness.volatilityScore > maxVolatility) {
          continue;
        }
        if (excludeCgpa && student.cgpa && student.cgpa < (roleData?.minCgpa || 0)) {
          // Skip CGPA filter if excludeCgpa is true
        } else if (student.cgpa && roleData?.minCgpa && student.cgpa < roleData.minCgpa) {
          continue;
        }

        const trajectory = await getReadinessTrajectory(student.user_id, roleId);
        const failureRecovery = await getFailureRecoveryGraph(student.user_id);
        const recoveryRate = failureRecovery.length > 0
          ? failureRecovery.reduce((sum, f) => sum + f.recoveryRate, 0) / failureRecovery.length
          : 0;

        candidates.push({
          candidateId: student.user_id,
          student: {
            id: student.user_id,
            email: student.email,
            name: student.name,
            role: 'student',
            createdAt: new Date(),
            updatedAt: new Date(),
            collegeId: student.college_id,
            collegeName: student.college_name,
            cgpa: student.cgpa,
            batch: student.batch,
            department: student.department,
          },
          readinessScore: readiness.readinessScore,
          volatilityScore: readiness.volatilityScore,
          skillSignals: readiness.requiredSkills,
          evidenceCount: readiness.evidenceCount,
          failureRecoveryRate: recoveryRate,
          trajectory,
          skillGraphMatches: skillMatches, // Include skill graph matches if used
        });
      } catch (error) {
        console.warn(`Failed to process candidate ${student.user_id}:`, error);
        continue;
      }
    }

    // Sort by readiness score
    candidates.sort((a, b) => b.readinessScore - a.readinessScore);

    // Apply pagination
    const paginated = candidates.slice(offset, offset + limit);

    res.json({
      candidates: paginated,
      total: candidates.length,
      limit,
      offset,
    });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Compare candidates
 * POST /api/recruiters/compare
 */
router.post('/compare', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { candidateIds, roleId } = req.body;

    if (!candidateIds || !Array.isArray(candidateIds) || candidateIds.length === 0) {
      return res.status(400).json({ error: 'candidateIds array is required' });
    }
    if (!roleId) {
      return res.status(400).json({ error: 'roleId is required' });
    }

    const db = getFirestore();
    const roleDoc = await db.collection('roles').doc(roleId).get();
    if (!roleDoc.exists) {
      return res.status(404).json({ error: 'Role not found' });
    }
    const roleData = roleDoc.data();
    const requiredSkills = roleData?.requiredSkills || [];

    const comparisons: CandidateComparison[] = [];

    for (const candidateId of candidateIds) {
      try {
        let student: any = null;
        
        // Try database first
        if (hasDatabase()) {
          try {
            const pool = getPool();
            const studentResult = await pool.query(
              'SELECT s.*, u.name, u.email FROM students s JOIN users u ON s.user_id = u.id WHERE s.user_id = $1',
              [candidateId]
            );
            if (studentResult.rows.length > 0) {
              student = studentResult.rows[0];
            }
          } catch (dbError) {
            console.warn('Database query failed, using Firestore:', dbError);
          }
        }
        
        // Fallback to Firestore
        if (!student) {
          const userDoc = await db.collection('users').doc(candidateId).get();
          if (!userDoc.exists) continue;
          
          const userData = userDoc.data();
          const studentData = await db.collection('students')
            .where('userId', '==', candidateId)
            .limit(1)
            .get();
          
          if (studentData.empty) continue;
          
          const studentDoc = studentData.docs[0].data();
          student = {
            user_id: candidateId,
            college_id: studentDoc.collegeId || 'unknown',
            college_name: studentDoc.collegeName || 'Unknown',
            cgpa: studentDoc.cgpa || null,
            batch: studentDoc.batch || '2024',
            department: studentDoc.department || '',
            name: userData?.name || '',
            email: userData?.email || '',
          };
        }

        if (!student) continue;
        const readiness = await calculateRoleReadiness(candidateId, roleId, requiredSkills);
        const trajectory = await getReadinessTrajectory(candidateId, roleId);
        const failureRecovery = await getFailureRecoveryGraph(candidateId);
        const recoveryRate = failureRecovery.length > 0
          ? failureRecovery.reduce((sum, f) => sum + f.recoveryRate, 0) / failureRecovery.length
          : 0;

        comparisons.push({
          candidateId,
          student: {
            id: candidateId,
            email: student.email,
            name: student.name,
            role: 'student',
            createdAt: new Date(),
            updatedAt: new Date(),
            collegeId: student.college_id,
            collegeName: student.college_name,
            cgpa: student.cgpa,
            batch: student.batch,
            department: student.department,
          },
          readinessScore: readiness.readinessScore,
          volatilityScore: readiness.volatilityScore,
          skillSignals: readiness.requiredSkills,
          evidenceCount: readiness.evidenceCount,
          failureRecoveryRate: recoveryRate,
          trajectory,
        });
      } catch (error) {
        console.warn(`Failed to compare candidate ${candidateId}:`, error);
      }
    }

    res.json({ comparisons });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Run counterfactual hiring simulation
 * POST /api/recruiters/simulate
 */
router.post('/simulate', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { roleId, simulationType } = req.body;

    if (!roleId || !simulationType) {
      return res.status(400).json({ error: 'roleId and simulationType are required' });
    }

    if (!['with_cgpa', 'without_cgpa', 'with_college', 'without_college'].includes(simulationType)) {
      return res.status(400).json({ error: 'Invalid simulationType' });
    }

    const simulation = await runHiringSimulation(req.user.id, roleId, simulationType);
    res.json({ simulation });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get bias metrics
 * GET /api/recruiters/bias-metrics
 */
router.get('/bias-metrics', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const metrics = await getBiasMetrics(req.user.id);
    res.json({ metrics });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Create or update role
 * POST /api/recruiters/roles
 */
router.post('/roles', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { name, requiredSkills, minCgpa, minReadiness, maxVolatility } = req.body;

    if (!name || !requiredSkills || !Array.isArray(requiredSkills)) {
      return res.status(400).json({ error: 'name and requiredSkills array are required' });
    }

    const db = getFirestore();
    
    // Get recruiter's company - try database first, fallback to Firestore
    let companyId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const recruiterResult = await pool.query(
          'SELECT company_id FROM recruiters WHERE user_id = $1',
          [req.user.id]
        );
        if (recruiterResult.rows.length > 0) {
          companyId = recruiterResult.rows[0].company_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!companyId) {
      const recruiterDoc = await db.collection('recruiters')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (recruiterDoc.empty) {
        return res.status(404).json({ error: 'Recruiter profile not found' });
      }
      
      companyId = recruiterDoc.docs[0].data().companyId || 'unknown';
    }
    const roleId = `role_${Date.now()}_${req.user.id}`;

    // Create role in Firestore
    await db.collection('roles').doc(roleId).set({
      id: roleId,
      name,
      companyId,
      requiredSkills,
      minCgpa: minCgpa || null,
      minReadiness: minReadiness || 0.7,
      maxVolatility: maxVolatility || 0.5,
      createdAt: new Date(),
    });

    // Also store in PostgreSQL for queries (if available)
    if (hasDatabase()) {
      try {
        const pool = getPool();
        await pool.query(`
          INSERT INTO roles (id, name, company_id, required_skills, min_cgpa, min_readiness, max_volatility)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [roleId, name, companyId, JSON.stringify(requiredSkills), minCgpa, minReadiness, maxVolatility]);
      } catch (dbError) {
        console.warn('Failed to store role in database:', dbError);
        // Continue anyway - role is stored in Firestore
      }
    }

    res.json({ success: true, roleId });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get all roles for a recruiter
 * GET /api/recruiters/roles
 */
router.get('/roles', requireRole('recruiter'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const db = getFirestore();
    
    // Get recruiter's company
    let companyId: string | null = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const recruiterResult = await pool.query(
          'SELECT company_id FROM recruiters WHERE user_id = $1',
          [req.user.id]
        );
        if (recruiterResult.rows.length > 0) {
          companyId = recruiterResult.rows[0].company_id;
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore
    if (!companyId) {
      const recruiterDoc = await db.collection('recruiters')
        .where('userId', '==', req.user.id)
        .limit(1)
        .get();
      
      if (!recruiterDoc.empty) {
        companyId = recruiterDoc.docs[0].data().companyId || 'unknown';
      }
    }
    
    // Get roles for this company
    const rolesSnapshot = await db.collection('roles')
      .where('companyId', '==', companyId)
      .get();
    
    const roles = rolesSnapshot.docs.map(doc => doc.data());
    
    res.json({ roles });
  } catch (error: any) {
    next(error);
  }
});

export default router;

