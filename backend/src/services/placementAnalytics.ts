/**
 * Placement Cell Analytics Service
 * Early warning system and cohort analysis
 */

import { getFirestore } from '../config/firebase.js';
import { getPool } from '../config/database.js';
import { CohortReadiness, EarlyWarningAlert, TrainingROI } from '../../../shared/types/index.js';
import { calculateRoleReadiness } from './signalEngine.js';

/**
 * Calculate cohort readiness for a role
 */
export async function calculateCohortReadiness(
  collegeId: string,
  batch: string,
  roleId: string,
  department?: string
): Promise<CohortReadiness> {
  const pool = getPool();
  const db = getFirestore();
  
  // Get students in cohort
  let query = `
    SELECT user_id FROM students 
    WHERE college_id = $1 AND batch = $2
  `;
  const params: any[] = [collegeId, batch];
  
  if (department) {
    query += ' AND department = $3';
    params.push(department);
  }
  
  const studentsResult = await pool.query(query, params);
  const studentIds = studentsResult.rows.map(r => r.user_id);
  
  if (studentIds.length === 0) {
    throw new Error('No students found in cohort');
  }
  
  // Get role requirements
  const roleDoc = await db.collection('roles').doc(roleId).get();
  if (!roleDoc.exists) {
    throw new Error(`Role ${roleId} not found`);
  }
  const roleData = roleDoc.data();
  const requiredSkills = roleData?.requiredSkills || [];
  
  // Calculate readiness for each student
  const readinessScores: number[] = [];
  let readyCount = 0;
  
  for (const studentId of studentIds) {
    try {
      const readiness = await calculateRoleReadiness(studentId, roleId, requiredSkills);
      readinessScores.push(readiness.readinessScore);
      
      if (readiness.readinessScore >= 0.7) {
        readyCount++;
      }
    } catch (error) {
      // Skip students with no data
      console.warn(`Failed to calculate readiness for ${studentId}:`, error);
    }
  }
  
  const averageReadiness = readinessScores.length > 0
    ? readinessScores.reduce((a, b) => a + b, 0) / readinessScores.length
    : 0;
  
  // Estimate expected demand (placeholder - would come from historical data)
  const expectedDemand = Math.ceil(studentIds.length * 0.3); // Assume 30% placement rate
  const supplyGap = readyCount - expectedDemand;
  
  // Determine risk level
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (supplyGap < -10) riskLevel = 'high';
  else if (supplyGap < -5) riskLevel = 'medium';
  
  const cohortReadiness: CohortReadiness = {
    collegeId,
    batch,
    department,
    roleId,
    roleName: roleData?.name || 'Unknown',
    totalStudents: studentIds.length,
    readyCount,
    averageReadiness,
    supplyGap,
    riskLevel,
    lastUpdated: new Date(),
  };
  
  // Store result
  await db.collection('cohort_readiness')
    .doc(`${collegeId}_${batch}_${roleId}`)
    .set(cohortReadiness);
  
  return cohortReadiness;
}

/**
 * Generate early warning alerts
 */
export async function generateEarlyWarnings(collegeId: string): Promise<EarlyWarningAlert[]> {
  const db = getFirestore();
  
  // Get all cohort readiness data for this college
  const cohortRef = db.collection('cohort_readiness')
    .where('collegeId', '==', collegeId);
  
  const snapshot = await cohortRef.get();
  const cohorts = snapshot.docs.map(doc => doc.data() as CohortReadiness);
  
  const alerts: EarlyWarningAlert[] = [];
  
  for (const cohort of cohorts) {
    // Undersupply alert
    if (cohort.supplyGap < -10) {
      alerts.push({
        id: `alert_${Date.now()}_${cohort.roleId}`,
        collegeId,
        alertType: 'undersupply',
        roleId: cohort.roleId,
        roleName: cohort.roleName,
        severity: cohort.supplyGap < -20 ? 'critical' : 'high',
        message: `Critical undersupply: Only ${cohort.readyCount} students ready for ${cohort.roleName}, need ${Math.abs(cohort.supplyGap)} more`,
        predictedDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days from now
        currentGap: cohort.supplyGap,
        timestamp: new Date(),
      });
    }
    
    // Oversupply alert
    if (cohort.supplyGap > 20) {
      alerts.push({
        id: `alert_${Date.now()}_${cohort.roleId}_oversupply`,
        collegeId,
        alertType: 'oversupply',
        roleId: cohort.roleId,
        roleName: cohort.roleName,
        severity: 'medium',
        message: `Oversupply: ${cohort.readyCount} students ready for ${cohort.roleName}, but only ${cohort.supplyGap} positions expected`,
        predictedDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        currentGap: cohort.supplyGap,
        timestamp: new Date(),
      });
    }
    
    // Skill gap alert
    if (cohort.averageReadiness < 0.5) {
      alerts.push({
        id: `alert_${Date.now()}_${cohort.roleId}_skillgap`,
        collegeId,
        alertType: 'skill_gap',
        roleId: cohort.roleId,
        roleName: cohort.roleName,
        severity: 'high',
        message: `Skill gap: Average readiness only ${(cohort.averageReadiness * 100).toFixed(1)}% for ${cohort.roleName}`,
        predictedDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        currentGap: cohort.supplyGap,
        timestamp: new Date(),
      });
    }
  }
  
  // Store alerts
  for (const alert of alerts) {
    await db.collection('early_warnings').doc(alert.id).set(alert);
  }
  
  return alerts;
}

/**
 * Calculate training ROI for courses
 */
export async function calculateTrainingROI(
  courseId: string,
  collegeId: string
): Promise<TrainingROI> {
  const db = getFirestore();
  const pool = getPool();
  
  // Get course info
  const courseDoc = await db.collection('courses').doc(courseId).get();
  if (!courseDoc.exists) {
    throw new Error(`Course ${courseId} not found`);
  }
  const courseData = courseDoc.data();
  
  // Get students enrolled
  const enrollmentsRef = db.collection('course_enrollments')
    .where('courseId', '==', courseId)
    .where('collegeId', '==', collegeId);
  
  const enrollmentsSnapshot = await enrollmentsRef.get();
  const studentIds = enrollmentsSnapshot.docs.map(doc => doc.data().studentId);
  
  // Get skills generated from this course
  const skillsRef = db.collection('skill_evidence')
    .where('provenance', '==', 'course')
    .where('provenanceId', '==', courseId);
  
  const skillsSnapshot = await skillsRef.get();
  const skills = skillsSnapshot.docs.map(doc => doc.data());
  
  // Group by skill
  const skillsByType: Record<string, { count: number; totalStrength: number }> = {};
  
  for (const skill of skills) {
    if (!skillsByType[skill.skillName]) {
      skillsByType[skill.skillName] = { count: 0, totalStrength: 0 };
    }
    skillsByType[skill.skillName].count++;
    skillsByType[skill.skillName].totalStrength += skill.strength || 0;
  }
  
  const skillsGenerated = Object.entries(skillsByType).map(([skillName, data]) => ({
    skillName,
    studentsWithSkill: data.count,
    averageStrength: data.totalStrength / data.count,
  }));
  
  // Calculate placement impact (simplified - would need historical comparison)
  // For now, estimate based on readiness improvement
  const placementImpact = skillsGenerated.length > 0 ? 15 : 0; // Placeholder
  
  return {
    courseId,
    courseName: courseData?.name || 'Unknown',
    collegeId,
    studentsEnrolled: studentIds.length,
    skillsGenerated,
    placementImpact,
    timestamp: new Date(),
  };
}

