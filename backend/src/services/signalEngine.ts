/**
 * Employability Signal Engine
 * Core service for computing readiness scores, volatility, and decay
 */

import { getFirestore } from '../config/firebase.js';
import { 
  SkillSignal, 
  RoleReadiness, 
  SkillEvidence,
  ReadinessTrajectory 
} from '../../../shared/types/index.js';
import { differenceInDays, subDays } from 'date-fns';

const HALF_LIFE_DEFAULT = 90; // days
const DECAY_RATE_DEFAULT = 0.01; // per day

/**
 * Calculate skill signal with decay
 * Uses exponential decay: strength = baseStrength * e^(-decayRate * daysSinceReinforcement)
 */
export async function calculateSkillSignal(
  studentId: string,
  skillName: string
): Promise<SkillSignal> {
  try {
    const db = getFirestore();
    const skillRef = db.collection('skill_evidence')
      .where('studentId', '==', studentId)
      .where('skillName', '==', skillName);

    const snapshot = await skillRef.get();
  
  if (snapshot.empty) {
    return {
      skillName,
      skillCategory: 'unknown',
      currentStrength: 0,
      baseStrength: 0,
      halfLife: HALF_LIFE_DEFAULT,
      lastReinforced: new Date(),
      decayRate: DECAY_RATE_DEFAULT,
      evidenceCount: 0,
      provenance: {
        course: 0,
        project: 0,
        self_learning: 0,
        company_task: 0,
      },
    };
  }

  const evidences = snapshot.docs.map(doc => doc.data() as SkillEvidence);
  
  // Calculate base strength from all evidence
  const baseStrength = evidences.reduce((sum, ev) => sum + ev.strength, 0) / evidences.length;
  
  // Find most recent reinforcement
  const sortedByTime = evidences.sort((a, b) => 
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  const lastReinforced = new Date(sortedByTime[0].timestamp);
  
  // Calculate decay
  const daysSinceReinforcement = differenceInDays(new Date(), lastReinforced);
  const halfLife = HALF_LIFE_DEFAULT;
  const decayRate = Math.log(2) / halfLife; // Natural log for exponential decay
  const decayFactor = Math.exp(-decayRate * daysSinceReinforcement);
  const currentStrength = baseStrength * decayFactor;
  
  // Count provenance
  const provenance = {
    course: evidences.filter(e => e.provenance === 'course').length,
    project: evidences.filter(e => e.provenance === 'project').length,
    self_learning: evidences.filter(e => e.provenance === 'self_learning').length,
    company_task: evidences.filter(e => e.provenance === 'company_task').length,
  };

  return {
    skillName,
    skillCategory: evidences[0]?.skillCategory || 'unknown',
    currentStrength: Math.max(0, Math.min(1, currentStrength)),
    baseStrength: Math.max(0, Math.min(1, baseStrength)),
    halfLife,
    lastReinforced,
    decayRate,
    evidenceCount: evidences.length,
    provenance,
  };
  } catch (error) {
    console.warn(`Failed to calculate skill signal for ${skillName}:`, error);
    // Return empty signal if Firestore fails
    return {
      skillName,
      skillCategory: 'unknown',
      currentStrength: 0,
      baseStrength: 0,
      halfLife: HALF_LIFE_DEFAULT,
      lastReinforced: new Date(),
      decayRate: DECAY_RATE_DEFAULT,
      evidenceCount: 0,
      provenance: {
        course: 0,
        project: 0,
        self_learning: 0,
        company_task: 0,
      },
    };
  }
}

/**
 * Calculate role-specific readiness score
 * Includes confidence interval and volatility
 */
export async function calculateRoleReadiness(
  studentId: string,
  roleId: string,
  requiredSkills: string[]
): Promise<RoleReadiness> {
  try {
    const db = getFirestore();
    
    // Get role requirements
    const roleDoc = await db.collection('roles').doc(roleId).get();
    if (!roleDoc.exists) {
      // Return default readiness if role not found
      return {
        roleId,
        roleName: 'Unknown',
        readinessScore: 0,
        confidenceInterval: { lower: 0, upper: 0 },
        volatilityScore: 0.5,
        requiredSkills: [],
        missingSkills: requiredSkills,
        evidenceCount: 0,
        lastUpdated: new Date(),
      };
    }
    const roleData = roleDoc.data();
  
  // Calculate signals for all required skills
  const skillSignals: SkillSignal[] = [];
  for (const skillName of requiredSkills) {
    const signal = await calculateSkillSignal(studentId, skillName);
    skillSignals.push(signal);
  }

  // Calculate readiness score (weighted average of skill signals)
  const readinessScore = skillSignals.reduce((sum, s) => sum + s.currentStrength, 0) / skillSignals.length;
  
  // Calculate confidence interval (based on evidence count)
  const totalEvidence = skillSignals.reduce((sum, s) => sum + s.evidenceCount, 0);
  const avgEvidence = totalEvidence / skillSignals.length;
  const confidenceWidth = Math.min(0.2, 1 / Math.sqrt(avgEvidence + 1)); // Narrower with more evidence
  const confidenceInterval = {
    lower: Math.max(0, readinessScore - confidenceWidth),
    upper: Math.min(1, readinessScore + confidenceWidth),
  };

  // Calculate volatility (based on trajectory variance)
  const volatilityScore = await calculateVolatility(studentId, roleId);

  // Identify missing skills
  const missingSkills = skillSignals
    .filter(s => s.currentStrength < 0.5)
    .map(s => s.skillName);

  return {
    roleId,
    roleName: roleData?.name || 'Unknown',
    readinessScore: Math.max(0, Math.min(1, readinessScore)),
    confidenceInterval,
    volatilityScore,
    requiredSkills: skillSignals,
    missingSkills,
    evidenceCount: totalEvidence,
    lastUpdated: new Date(),
  };
  } catch (error) {
    console.warn(`Failed to calculate role readiness for ${roleId}:`, error);
    // Return default readiness if calculation fails
    return {
      roleId,
      roleName: 'Unknown',
      readinessScore: 0,
      confidenceInterval: { lower: 0, upper: 0 },
      volatilityScore: 0.5,
      requiredSkills: [],
      missingSkills: requiredSkills,
      evidenceCount: 0,
      lastUpdated: new Date(),
    };
  }
}

/**
 * Calculate readiness volatility score
 * Measures stability of readiness over time (lower is better)
 */
export async function calculateVolatility(
  studentId: string,
  roleId: string
): Promise<number> {
  const db = getFirestore();
  
  // Get trajectory data (last 90 days)
  const trajectoryRef = db.collection('readiness_trajectories')
    .where('studentId', '==', studentId)
    .where('roleId', '==', roleId)
    .orderBy('timestamp', 'desc')
    .limit(30);

  const snapshot = await trajectoryRef.get();
  
  if (snapshot.empty || snapshot.size < 2) {
    return 0.5; // Default moderate volatility if no history
  }

  const dataPoints = snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      timestamp: data.timestamp.toDate(),
      readinessScore: data.readinessScore,
    };
  }).reverse(); // Oldest first

  // Calculate variance
  const scores = dataPoints.map(d => d.readinessScore);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  // Normalize to 0-1 (volatility score)
  // Higher stdDev = higher volatility
  const volatilityScore = Math.min(1, stdDev * 2); // Scale factor

  return volatilityScore;
}

/**
 * Get readiness trajectory for visualization
 */
export async function getReadinessTrajectory(
  studentId: string,
  roleId: string,
  days: number = 90
): Promise<ReadinessTrajectory> {
  try {
    const db = getFirestore();
    const cutoffDate = subDays(new Date(), days);
    
    const trajectoryRef = db.collection('readiness_trajectories')
      .where('studentId', '==', studentId)
      .where('roleId', '==', roleId)
      .where('timestamp', '>=', cutoffDate)
      .orderBy('timestamp', 'asc');

    const snapshot = await trajectoryRef.get();
    
    const dataPoints = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        timestamp: data.timestamp.toDate(),
        readinessScore: data.readinessScore,
        volatilityScore: data.volatilityScore || 0,
      };
    });

    return {
      studentId,
      roleId,
      dataPoints,
    };
  } catch (error) {
    console.warn(`Failed to get readiness trajectory for ${roleId}:`, error);
    // Return empty trajectory if Firestore fails
    return {
      studentId,
      roleId,
      dataPoints: [],
    };
  }
}

/**
 * Recompute all signals for a student
 * Called when new evidence is added
 */
export async function recomputeSignals(studentId: string) {
  const db = getFirestore();
  
  // Get all roles
  const rolesSnapshot = await db.collection('roles').get();
  
  for (const roleDoc of rolesSnapshot.docs) {
    const roleData = roleDoc.data();
    const requiredSkills = roleData.requiredSkills || [];
    
    if (requiredSkills.length === 0) continue;
    
    const readiness = await calculateRoleReadiness(studentId, roleDoc.id, requiredSkills);
    
    // Store trajectory point
    await db.collection('readiness_trajectories').add({
      studentId,
      roleId: roleDoc.id,
      timestamp: new Date(),
      readinessScore: readiness.readinessScore,
      volatilityScore: readiness.volatilityScore,
    });
    
    // Update current readiness
    await db.collection('role_readiness')
      .doc(`${studentId}_${roleDoc.id}`)
      .set({
        ...readiness,
        lastUpdated: new Date(),
      }, { merge: true });
  }
}

