/**
 * Failure Analysis Service
 * Tracks and analyzes failure patterns and recovery
 */

import { getFirestore } from '../config/firebase.js';
import { FailureAttempt, RecoveryPattern } from '../../../shared/types/index.js';

/**
 * Record a failure attempt
 */
export async function recordFailure(failure: Omit<FailureAttempt, 'id'>): Promise<string> {
  const db = getFirestore();
  const docRef = await db.collection('failure_attempts').add({
    ...failure,
    timestamp: new Date(),
  });
  return docRef.id;
}

/**
 * Record recovery from failure
 */
export async function recordRecovery(
  failureId: string,
  recovery: {
    recoveryTimestamp: Date;
    recoveryMethod: string;
    recoveryQuality: number;
  }
): Promise<void> {
  const db = getFirestore();
  
  // Update failure attempt
  await db.collection('failure_attempts').doc(failureId).update({
    recoveryTimestamp: recovery.recoveryTimestamp,
    recoveryMethod: recovery.recoveryMethod,
    status: 'recovered',
  });

  // Get failure data
  const failureDoc = await db.collection('failure_attempts').doc(failureId).get();
  const failureData = failureDoc.data() as FailureAttempt;
  
  if (!failureData) return;

  // Calculate recovery time
  const recoveryTime = (recovery.recoveryTimestamp.getTime() - 
    new Date(failureData.failureTimestamp).getTime()) / 1000; // seconds

  // Create recovery pattern
  await db.collection('recovery_patterns').add({
    studentId: failureData.studentId,
    skillName: failureData.skillName,
    failureSequence: [failureData.failureReason],
    recoveryTime,
    recoveryQuality: recovery.recoveryQuality,
    timestamp: new Date(),
  });
}

/**
 * Get failure-to-recovery graph for a student
 */
export async function getFailureRecoveryGraph(studentId: string) {
  try {
    const db = getFirestore();
    
    const failuresRef = db.collection('failure_attempts')
      .where('studentId', '==', studentId)
      .orderBy('failureTimestamp', 'desc')
      .limit(100);

    const failuresSnapshot = await failuresRef.get();
    
    const failures = failuresSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as FailureAttempt[];

    // Group by skill
    const bySkill: Record<string, {
      failures: FailureAttempt[];
      recoveries: number;
      avgRecoveryTime: number;
      recoveryRate: number;
    }> = {};

    for (const failure of failures) {
      if (!bySkill[failure.skillName]) {
        bySkill[failure.skillName] = {
          failures: [],
          recoveries: 0,
          avgRecoveryTime: 0,
          recoveryRate: 0,
        };
      }

      bySkill[failure.skillName].failures.push(failure);
      
      if (failure.recoveryTimestamp) {
        bySkill[failure.skillName].recoveries++;
        const recoveryTime = (new Date(failure.recoveryTimestamp).getTime() - 
          new Date(failure.failureTimestamp).getTime()) / 1000;
        bySkill[failure.skillName].avgRecoveryTime += recoveryTime;
      }
    }

    // Calculate metrics
    const result = Object.entries(bySkill).map(([skillName, data]) => {
      const recoveryRate = data.failures.length > 0 
        ? data.recoveries / data.failures.length 
        : 0;
      const avgRecoveryTime = data.recoveries > 0
        ? data.avgRecoveryTime / data.recoveries
        : 0;

      return {
        skillName,
        totalFailures: data.failures.length,
        recoveries: data.recoveries,
        recoveryRate,
        avgRecoveryTime,
        failures: data.failures,
      };
    });

    return result;
  } catch (error) {
    console.warn('Failed to get failure recovery graph:', error);
    return [];
  }
}

/**
 * Get misconception patterns
 */
export async function getMisconceptionPatterns(studentId: string) {
  try {
    const db = getFirestore();
    
    const failuresRef = db.collection('failure_attempts')
      .where('studentId', '==', studentId)
      .where('misconceptionPattern', '!=', null);

    const snapshot = await failuresRef.get();
    
    const patterns: Record<string, number> = {};
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const pattern = data.misconceptionPattern;
      if (pattern) {
        patterns[pattern] = (patterns[pattern] || 0) + 1;
      }
    });

    return Object.entries(patterns)
      .map(([pattern, count]) => ({ pattern, count }))
      .sort((a, b) => b.count - a.count);
  } catch (error) {
    console.warn('Failed to get misconception patterns:', error);
    return [];
  }
}

