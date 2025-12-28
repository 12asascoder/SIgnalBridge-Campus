/**
 * Hiring Workflow Service
 * End-to-end ATS pipeline (apply, interview, offer, accept)
 */

import { getPool } from '../config/database.js';
import type { HiringWorkflow } from '../../../shared/types/governance.js';

/**
 * Apply to a job
 */
export async function applyToJob(
  jobPostingId: string,
  studentId: string
): Promise<HiringWorkflow> {
  try {
    const pool = getPool();
    
    // Get job posting to find recruiter
    const jobResult = await pool.query(`
      SELECT recruiter_id FROM job_postings WHERE id = $1
    `, [jobPostingId]);
    
    if (jobResult.rows.length === 0) {
      throw new Error('Job posting not found');
    }

    const recruiterId = jobResult.rows[0].recruiter_id;
    const workflowId = `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO hiring_workflows (
        id, job_posting_id, student_id, recruiter_id, status, current_stage, 
        stages_completed, joining_probability, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, 'applied', 'application', ARRAY['applied'], 0.5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `, [workflowId, jobPostingId, studentId, recruiterId]);

    return mapWorkflowRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to apply to job:', error);
    throw error;
  }
}

/**
 * Update workflow status (shortlist, interview, offer, etc.)
 */
export async function updateWorkflowStatus(
  workflowId: string,
  status: HiringWorkflow['status'],
  stage: string,
  additionalData?: {
    interviewFeedback?: any;
    offerDetails?: any;
    joiningProbability?: number;
  }
): Promise<HiringWorkflow> {
  try {
    const pool = getPool();
    
    // Get current workflow
    const currentResult = await pool.query(`
      SELECT * FROM hiring_workflows WHERE id = $1
    `, [workflowId]);
    
    if (currentResult.rows.length === 0) {
      throw new Error('Workflow not found');
    }

    const current = currentResult.rows[0];
    const stagesCompleted = [...(current.stages_completed || []), stage];

    const result = await pool.query(`
      UPDATE hiring_workflows
      SET 
        status = $1,
        current_stage = $2,
        stages_completed = $3,
        interview_feedback = CASE WHEN $4 IS NOT NULL THEN $4 ELSE interview_feedback END,
        offer_details = CASE WHEN $5 IS NOT NULL THEN $5 ELSE offer_details END,
        joining_probability = COALESCE($6, joining_probability),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $7
      RETURNING *
    `, [
      status,
      stage,
      stagesCompleted,
      additionalData?.interviewFeedback ? JSON.stringify(additionalData.interviewFeedback) : null,
      additionalData?.offerDetails ? JSON.stringify(additionalData.offerDetails) : null,
      additionalData?.joiningProbability || null,
      workflowId,
    ]);

    return mapWorkflowRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to update workflow status:', error);
    throw error;
  }
}

/**
 * Extend offer
 */
export async function extendOffer(
  workflowId: string,
  offerDetails: {
    position: string;
    salary: number;
    location: string;
    startDate: Date;
    benefits: string[];
    expiresAt: Date;
  }
): Promise<HiringWorkflow> {
  try {
    const offerData = {
      ...offerDetails,
      extendedAt: new Date(),
    };

    return await updateWorkflowStatus(
      workflowId,
      'offer_extended',
      'offer',
      { offerDetails: offerData }
    );
  } catch (error) {
    console.error('Failed to extend offer:', error);
    throw error;
  }
}

/**
 * Accept or reject offer
 */
export async function respondToOffer(
  workflowId: string,
  decision: 'accept' | 'reject'
): Promise<HiringWorkflow> {
  try {
    const status = decision === 'accept' ? 'offer_accepted' : 'offer_rejected';
    return await updateWorkflowStatus(workflowId, status, decision);
  } catch (error) {
    console.error('Failed to respond to offer:', error);
    throw error;
  }
}

/**
 * Mark offer as reneged
 */
export async function markOfferReneged(workflowId: string): Promise<HiringWorkflow> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      UPDATE hiring_workflows
      SET 
        offer_reneged = true,
        status = 'rejected',
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `, [workflowId]);

    // Update recruiter trust index
    const workflow = mapWorkflowRow(result.rows[0]);
    await updateRecruiterTrustIndex(workflow.recruiterId, { offerRenege: true });

    return workflow;
  } catch (error) {
    console.error('Failed to mark offer as reneged:', error);
    throw error;
  }
}

/**
 * Get workflows for a student
 */
export async function getStudentWorkflows(studentId: string): Promise<HiringWorkflow[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM hiring_workflows
      WHERE student_id = $1
      ORDER BY updated_at DESC
    `, [studentId]);

    return result.rows.map(mapWorkflowRow);
  } catch (error) {
    console.error('Failed to get student workflows:', error);
    return [];
  }
}

/**
 * Get workflows for a recruiter
 */
export async function getRecruiterWorkflows(recruiterId: string): Promise<HiringWorkflow[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM hiring_workflows
      WHERE recruiter_id = $1
      ORDER BY updated_at DESC
    `, [recruiterId]);

    return result.rows.map(mapWorkflowRow);
  } catch (error) {
    console.error('Failed to get recruiter workflows:', error);
    return [];
  }
}

/**
 * Calculate joining probability
 */
export async function calculateJoiningProbability(workflowId: string): Promise<number> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM hiring_workflows WHERE id = $1
    `, [workflowId]);
    
    if (result.rows.length === 0) {
      return 0.5;
    }

    const workflow = mapWorkflowRow(result.rows[0]);
    
    // Simple probability calculation based on stage
    let probability = 0.5;
    
    if (workflow.status === 'applied') probability = 0.3;
    if (workflow.status === 'shortlisted') probability = 0.5;
    if (workflow.status === 'interview_scheduled') probability = 0.6;
    if (workflow.status === 'interview_completed') probability = 0.7;
    if (workflow.status === 'offer_extended') probability = 0.8;
    if (workflow.status === 'offer_accepted') probability = 0.95;
    
    // Adjust based on offer details
    if (workflow.offerDetails) {
      const daysUntilExpiry = Math.floor(
        (new Date(workflow.offerDetails.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      if (daysUntilExpiry < 3) probability += 0.1; // Urgency increases acceptance
    }

    return Math.min(1.0, Math.max(0.0, probability));
  } catch (error) {
    console.error('Failed to calculate joining probability:', error);
    return 0.5;
  }
}

/**
 * Update recruiter trust index (called when offer is reneged)
 */
async function updateRecruiterTrustIndex(
  recruiterId: string,
  update: { offerRenege?: boolean }
): Promise<void> {
  try {
    const pool = getPool();
    
    if (update.offerRenege) {
      await pool.query(`
        INSERT INTO recruiter_trust_index (recruiter_id, offer_renege_count, last_updated)
        VALUES ($1, 1, CURRENT_TIMESTAMP)
        ON CONFLICT (recruiter_id) DO UPDATE SET
          offer_renege_count = recruiter_trust_index.offer_renege_count + 1,
          last_updated = CURRENT_TIMESTAMP
      `, [recruiterId]);
    }
  } catch (error) {
    console.error('Failed to update recruiter trust index:', error);
  }
}

/**
 * Map database row to HiringWorkflow
 */
function mapWorkflowRow(row: any): HiringWorkflow {
  return {
    id: row.id,
    jobPostingId: row.job_posting_id,
    studentId: row.student_id,
    recruiterId: row.recruiter_id,
    status: row.status,
    currentStage: row.current_stage,
    stagesCompleted: row.stages_completed || [],
    interviewFeedback: row.interview_feedback
      ? (typeof row.interview_feedback === 'string'
          ? JSON.parse(row.interview_feedback)
          : row.interview_feedback)
      : undefined,
    offerDetails: row.offer_details
      ? (typeof row.offer_details === 'string'
          ? JSON.parse(row.offer_details)
          : row.offer_details)
      : undefined,
    joiningProbability: parseFloat(row.joining_probability) || 0.5,
    offerReneged: row.offer_reneged || false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

