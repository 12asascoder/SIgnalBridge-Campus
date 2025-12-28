/**
 * Counterfactual Hiring Simulator
 * Simulates hiring outcomes with and without filters (CGPA, college)
 */

import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';
import { HiringSimulation, BiasMetrics } from '../../../shared/types/index.js';
import { calculateRoleReadiness } from './signalEngine.js';

/**
 * Run counterfactual hiring simulation
 */
export async function runHiringSimulation(
  recruiterId: string,
  roleId: string,
  simulationType: 'with_cgpa' | 'without_cgpa' | 'with_college' | 'without_college'
): Promise<HiringSimulation> {
  const db = getFirestore();
  
  // Get role requirements
  const roleDoc = await db.collection('roles').doc(roleId).get();
  if (!roleDoc.exists) {
    throw new Error(`Role ${roleId} not found`);
  }
  const roleData = roleDoc.data();
  const requiredSkills = roleData?.requiredSkills || [];
  const minReadiness = roleData?.minReadiness || 0.7;
  
  // Get all students - try database first, fallback to Firestore
  let candidates: any[] = [];
  
  if (hasDatabase()) {
    try {
      const pool = getPool();
      const studentsResult = await pool.query(`
        SELECT s.user_id, s.college_id, s.college_name, s.cgpa, s.batch, s.department
        FROM students s
        JOIN users u ON s.user_id = u.id
      `);
      candidates = studentsResult.rows;
    } catch (dbError) {
      console.warn('Database query failed, using Firestore:', dbError);
      // Fall through to Firestore
    }
  }
  
  // Fallback to Firestore if database unavailable or query failed
  if (candidates.length === 0) {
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
          candidates.push({
            user_id: doc.id,
            college_id: student.collegeId || 'unknown',
            college_name: student.collegeName || 'Unknown',
            cgpa: student.cgpa || null,
            batch: student.batch || '2024',
            department: student.department || '',
          });
        }
      }
    } catch (firestoreError) {
      console.warn('Firestore query failed:', firestoreError);
      // Return empty simulation if both fail
      return {
        id: `sim_${Date.now()}`,
        recruiterId,
        simulationType,
        candidateIds: [],
        results: [],
        timestamp: new Date(),
      };
    }
  }
  
  // Calculate readiness for all candidates
  const results = [];
  
  for (const candidate of candidates) {
    const readiness = await calculateRoleReadiness(candidate.user_id, roleId, requiredSkills);
    
    // Apply filters based on simulation type
    let hiredWithFilter = false;
    let hiredWithoutFilter = false;
    
    if (simulationType === 'with_cgpa' || simulationType === 'without_cgpa') {
      // With CGPA filter
      const cgpaFilter = candidate.cgpa && candidate.cgpa >= (roleData?.minCgpa || 0);
      hiredWithFilter = readiness.readinessScore >= minReadiness && cgpaFilter;
      
      // Without CGPA filter
      hiredWithoutFilter = readiness.readinessScore >= minReadiness;
    } else if (simulationType === 'with_college' || simulationType === 'without_college') {
      // Get recruiter's hiring rules
      let rules: any = null;
      
      if (hasDatabase()) {
        try {
          const pool = getPool();
          const rulesResult = await pool.query(`
            SELECT use_college_filter, allowed_colleges
            FROM hiring_rules
            WHERE recruiter_id = $1 AND role_id = $2
          `, [recruiterId, roleId]);
          rules = rulesResult.rows[0];
        } catch (dbError) {
          console.warn('Failed to fetch hiring rules from database:', dbError);
        }
      }
      
      // Fallback to Firestore
      if (!rules) {
        try {
          const rulesSnapshot = await db.collection('hiring_rules')
            .where('recruiterId', '==', recruiterId)
            .where('roleId', '==', roleId)
            .limit(1)
            .get();
          
          if (!rulesSnapshot.empty) {
            rules = rulesSnapshot.docs[0].data();
          }
        } catch (firestoreError) {
          console.warn('Failed to fetch hiring rules from Firestore:', firestoreError);
        }
      }
      
      const collegeFilter = rules?.use_college_filter && 
        rules?.allowed_colleges?.includes(candidate.college_name);
      
      // With college filter
      hiredWithFilter = readiness.readinessScore >= minReadiness && 
        (rules?.use_college_filter ? collegeFilter : true);
      
      // Without college filter
      hiredWithoutFilter = readiness.readinessScore >= minReadiness;
    }
    
    const biasDelta = hiredWithoutFilter && !hiredWithFilter ? 1 : 
                     !hiredWithoutFilter && hiredWithFilter ? -1 : 0;
    
    results.push({
      candidateId: candidate.user_id,
      hiredWithFilter,
      hiredWithoutFilter,
      readinessScore: readiness.readinessScore,
      biasDelta,
    });
  }
  
  // Store simulation
  const simulation: HiringSimulation = {
    id: `sim_${Date.now()}`,
    recruiterId,
    simulationType,
    candidateIds: candidates.map(c => c.user_id),
    results,
    timestamp: new Date(),
  };
  
  await db.collection('hiring_simulations').doc(simulation.id).set(simulation);
  
  // Update bias metrics
  await updateBiasMetrics(recruiterId, simulation);
  
  return simulation;
}

/**
 * Update bias metrics for a recruiter
 */
async function updateBiasMetrics(recruiterId: string, simulation: HiringSimulation) {
  const db = getFirestore();
  
  // Get all simulations for this recruiter
  const simulationsRef = db.collection('hiring_simulations')
    .where('recruiterId', '==', recruiterId);
  
  const snapshot = await simulationsRef.get();
  const simulations = snapshot.docs.map(doc => doc.data() as HiringSimulation);
  
  let totalSimulations = simulations.length;
  let falseNegatives = 0;
  let falsePositives = 0;
  let totalBiasDelta = 0;
  
  for (const sim of simulations) {
    for (const result of sim.results) {
      if (result.biasDelta > 0) {
        falseNegatives++; // Would have hired without filter
      } else if (result.biasDelta < 0) {
        falsePositives++; // Hired with filter but shouldn't have
      }
      totalBiasDelta += Math.abs(result.biasDelta);
    }
  }
  
  const biasDelta = totalBiasDelta / (simulations.reduce((sum, s) => sum + s.results.length, 0) || 1);
  
  const metrics: BiasMetrics = {
    recruiterId,
    totalSimulations,
    falseNegatives,
    falsePositives,
    biasDelta,
    lastUpdated: new Date(),
  };
  
  await db.collection('bias_metrics').doc(recruiterId).set(metrics);
}

/**
 * Get bias metrics for a recruiter
 */
export async function getBiasMetrics(recruiterId: string): Promise<BiasMetrics | null> {
  const db = getFirestore();
  const doc = await db.collection('bias_metrics').doc(recruiterId).get();
  
  if (!doc.exists) {
    return null;
  }
  
  return doc.data() as BiasMetrics;
}

