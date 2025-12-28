/**
 * Trust & Accountability Service
 * Recruiter and Student trust scores, reputation tracking
 */

import { getPool } from '../config/database.js';
import type { RecruiterTrustIndex, StudentTrustScore } from '../../../shared/types/governance.js';

/**
 * Get or create recruiter trust index
 */
export async function getRecruiterTrustIndex(recruiterId: string): Promise<RecruiterTrustIndex> {
  try {
    const pool = getPool();
    
    let result = await pool.query(`
      SELECT * FROM recruiter_trust_index WHERE recruiter_id = $1
    `, [recruiterId]);

    if (result.rows.length === 0) {
      // Create default trust index
      await pool.query(`
        INSERT INTO recruiter_trust_index (
          recruiter_id, reliability_score, offer_renege_count, 
          offer_acceptance_rate, last_updated
        )
        VALUES ($1, 1.0, 0, 1.0, CURRENT_TIMESTAMP)
      `, [recruiterId]);

      result = await pool.query(`
        SELECT * FROM recruiter_trust_index WHERE recruiter_id = $1
      `, [recruiterId]);
    }

    const row = result.rows[0];
    return {
      id: row.id,
      recruiterId: row.recruiter_id,
      reliabilityScore: parseFloat(row.reliability_score) || 1.0,
      offerRenegeCount: row.offer_renege_count || 0,
      offerAcceptanceRate: parseFloat(row.offer_acceptance_rate) || 1.0,
      responseTimeAvg: row.response_time_avg || null,
      studentFeedbackAvg: parseFloat(row.student_feedback_avg) || null,
      lastUpdated: row.last_updated,
    };
  } catch (error) {
    console.error('Failed to get recruiter trust index:', error);
    // Return default
    return {
      id: `trust_${recruiterId}`,
      recruiterId,
      reliabilityScore: 1.0,
      offerRenegeCount: 0,
      offerAcceptanceRate: 1.0,
      responseTimeAvg: null,
      studentFeedbackAvg: null,
      lastUpdated: new Date(),
    };
  }
}

/**
 * Update recruiter trust index
 */
export async function updateRecruiterTrustIndex(
  recruiterId: string,
  updates: Partial<Omit<RecruiterTrustIndex, 'id' | 'recruiterId' | 'lastUpdated'>>
): Promise<RecruiterTrustIndex> {
  try {
    const pool = getPool();
    
    // Calculate reliability score based on metrics
    let reliabilityScore = 1.0;
    
    if (updates.offerRenegeCount !== undefined) {
      // Penalize for reneges
      reliabilityScore -= updates.offerRenegeCount * 0.1;
    }
    
    if (updates.offerAcceptanceRate !== undefined) {
      // Lower acceptance rate = lower reliability
      reliabilityScore = reliabilityScore * updates.offerAcceptanceRate;
    }
    
    if (updates.studentFeedbackAvg !== undefined) {
      // Incorporate feedback
      reliabilityScore = (reliabilityScore + updates.studentFeedbackAvg) / 2;
    }
    
    reliabilityScore = Math.max(0.0, Math.min(1.0, reliabilityScore));

    await pool.query(`
      INSERT INTO recruiter_trust_index (
        recruiter_id, reliability_score, offer_renege_count,
        offer_acceptance_rate, response_time_avg, student_feedback_avg, last_updated
      )
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (recruiter_id) DO UPDATE SET
        reliability_score = $2,
        offer_renege_count = COALESCE($3, recruiter_trust_index.offer_renege_count),
        offer_acceptance_rate = COALESCE($4, recruiter_trust_index.offer_acceptance_rate),
        response_time_avg = COALESCE($5, recruiter_trust_index.response_time_avg),
        student_feedback_avg = COALESCE($6, recruiter_trust_index.student_feedback_avg),
        last_updated = CURRENT_TIMESTAMP
    `, [
      recruiterId,
      reliabilityScore,
      updates.offerRenegeCount || null,
      updates.offerAcceptanceRate || null,
      updates.responseTimeAvg || null,
      updates.studentFeedbackAvg || null,
    ]);

    return await getRecruiterTrustIndex(recruiterId);
  } catch (error) {
    console.error('Failed to update recruiter trust index:', error);
    throw error;
  }
}

/**
 * Get or create student trust score
 */
export async function getStudentTrustScore(studentId: string): Promise<StudentTrustScore> {
  try {
    const pool = getPool();
    
    let result = await pool.query(`
      SELECT * FROM student_trust_scores WHERE student_id = $1
    `, [studentId]);

    if (result.rows.length === 0) {
      // Create default trust score
      await pool.query(`
        INSERT INTO student_trust_scores (
          student_id, career_trust_score, resume_consistency_score,
          skill_verification_rate, offer_acceptance_rate, last_updated
        )
        VALUES ($1, 1.0, 1.0, 1.0, 1.0, CURRENT_TIMESTAMP)
      `, [studentId]);

      result = await pool.query(`
        SELECT * FROM student_trust_scores WHERE student_id = $1
      `, [studentId]);
    }

    const row = result.rows[0];
    return {
      id: row.id,
      studentId: row.student_id,
      careerTrustScore: parseFloat(row.career_trust_score) || 1.0,
      resumeConsistencyScore: parseFloat(row.resume_consistency_score) || 1.0,
      skillVerificationRate: parseFloat(row.skill_verification_rate) || 1.0,
      offerAcceptanceRate: parseFloat(row.offer_acceptance_rate) || 1.0,
      lastUpdated: row.last_updated,
    };
  } catch (error) {
    console.error('Failed to get student trust score:', error);
    // Return default
    return {
      id: `trust_${studentId}`,
      studentId,
      careerTrustScore: 1.0,
      resumeConsistencyScore: 1.0,
      skillVerificationRate: 1.0,
      offerAcceptanceRate: 1.0,
      lastUpdated: new Date(),
    };
  }
}

/**
 * Update student trust score based on career ledger drift
 */
export async function updateStudentTrustFromDrift(
  studentId: string,
  driftCount: number
): Promise<StudentTrustScore> {
  try {
    const pool = getPool();
    
    // Calculate consistency score (penalize for drift)
    const consistencyScore = Math.max(0.0, 1.0 - (driftCount * 0.1));
    
    await pool.query(`
      UPDATE student_trust_scores
      SET 
        resume_consistency_score = $1,
        career_trust_score = (career_trust_score + $1) / 2,
        last_updated = CURRENT_TIMESTAMP
      WHERE student_id = $2
    `, [consistencyScore, studentId]);

    return await getStudentTrustScore(studentId);
  } catch (error) {
    console.error('Failed to update student trust from drift:', error);
    throw error;
  }
}

/**
 * Calculate offer acceptance rate for student
 */
export async function calculateOfferAcceptanceRate(studentId: string): Promise<number> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'offer_extended') as total_offers,
        COUNT(*) FILTER (WHERE status = 'offer_accepted') as accepted_offers
      FROM hiring_workflows
      WHERE student_id = $1
    `, [studentId]);

    if (result.rows.length === 0 || result.rows[0].total_offers === 0) {
      return 1.0; // Default to 100% if no offers
    }

    const rate = result.rows[0].accepted_offers / result.rows[0].total_offers;
    
    // Update student trust score
    await pool.query(`
      UPDATE student_trust_scores
      SET 
        offer_acceptance_rate = $1,
        career_trust_score = (career_trust_score + $1) / 2,
        last_updated = CURRENT_TIMESTAMP
      WHERE student_id = $2
    `, [rate, studentId]);

    return rate;
  } catch (error) {
    console.error('Failed to calculate offer acceptance rate:', error);
    return 1.0;
  }
}

