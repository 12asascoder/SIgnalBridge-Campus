/**
 * Campus & University Governance Service
 * Handles placement cell workflows, policy enforcement, and campus-scoped visibility
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import type { 
  University, 
  PlacementPolicy, 
  JobPosting 
} from '../../../shared/types/governance.js';

/**
 * Get or create university
 */
export async function getOrCreateUniversity(
  universityId: string,
  name: string,
  code: string
): Promise<University> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      INSERT INTO universities (id, name, code, created_at, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET name = $2, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [universityId, name, code]);

    return result.rows[0];
  } catch (error) {
    console.error('Failed to get/create university:', error);
    throw error;
  }
}

/**
 * Create or update placement policy
 */
export async function upsertPlacementPolicy(
  policy: Omit<PlacementPolicy, 'id' | 'createdAt' | 'updatedAt'>
): Promise<PlacementPolicy> {
  try {
    const pool = getPool();
    const policyId = `policy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO placement_policies (id, university_id, placement_cell_id, policy_type, policy_config, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET 
        policy_config = $5,
        is_active = $6,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [
      policyId,
      policy.universityId,
      policy.placementCellId,
      policy.policyType,
      JSON.stringify(policy.policyConfig),
      policy.isActive
    ]);

    return {
      ...result.rows[0],
      policyConfig: typeof result.rows[0].policy_config === 'string' 
        ? JSON.parse(result.rows[0].policy_config) 
        : result.rows[0].policy_config,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    };
  } catch (error) {
    console.error('Failed to upsert placement policy:', error);
    throw error;
  }
}

/**
 * Get active policies for a university
 */
export async function getActivePolicies(universityId: string): Promise<PlacementPolicy[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM placement_policies
      WHERE university_id = $1 AND is_active = true
      ORDER BY created_at DESC
    `, [universityId]);

    return result.rows.map(row => ({
      id: row.id,
      universityId: row.university_id,
      placementCellId: row.placement_cell_id,
      policyType: row.policy_type,
      policyConfig: typeof row.policy_config === 'string' 
        ? JSON.parse(row.policy_config) 
        : row.policy_config,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    console.error('Failed to get active policies:', error);
    return [];
  }
}

/**
 * Create job posting (requires placement cell approval)
 */
export async function createJobPosting(
  job: Omit<JobPosting, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<JobPosting> {
  try {
    const pool = getPool();
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO job_postings (
        id, recruiter_id, role_id, title, description, university_ids, status, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      jobId,
      job.recruiterId,
      job.roleId,
      job.title,
      job.description,
      job.universityIds
    ]);

    return {
      id: result.rows[0].id,
      recruiterId: result.rows[0].recruiter_id,
      roleId: result.rows[0].role_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      universityIds: result.rows[0].university_ids,
      status: result.rows[0].status,
      placementCellApproverId: result.rows[0].placement_cell_approver_id,
      approvedAt: result.rows[0].approved_at,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    };
  } catch (error) {
    console.error('Failed to create job posting:', error);
    throw error;
  }
}

/**
 * Approve or reject job posting (placement cell action)
 */
export async function reviewJobPosting(
  jobId: string,
  placementCellId: string,
  decision: 'approved' | 'rejected'
): Promise<JobPosting> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      UPDATE job_postings
      SET 
        status = $1,
        placement_cell_approver_id = $2,
        approved_at = CASE WHEN $1 = 'approved' THEN CURRENT_TIMESTAMP ELSE NULL END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `, [decision, placementCellId, jobId]);

    if (result.rows.length === 0) {
      throw new Error('Job posting not found');
    }

    return {
      id: result.rows[0].id,
      recruiterId: result.rows[0].recruiter_id,
      roleId: result.rows[0].role_id,
      title: result.rows[0].title,
      description: result.rows[0].description,
      universityIds: result.rows[0].university_ids,
      status: result.rows[0].status,
      placementCellApproverId: result.rows[0].placement_cell_approver_id,
      approvedAt: result.rows[0].approved_at,
      createdAt: result.rows[0].created_at,
      updatedAt: result.rows[0].updated_at,
    };
  } catch (error) {
    console.error('Failed to review job posting:', error);
    throw error;
  }
}

/**
 * Get pending job postings for a university (placement cell view)
 */
export async function getPendingJobPostings(universityId: string): Promise<JobPosting[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM job_postings
      WHERE $1 = ANY(university_ids) AND status = 'pending'
      ORDER BY created_at DESC
    `, [universityId]);

    return result.rows.map(row => ({
      id: row.id,
      recruiterId: row.recruiter_id,
      roleId: row.role_id,
      title: row.title,
      description: row.description,
      universityIds: row.university_ids,
      status: row.status,
      placementCellApproverId: row.placement_cell_approver_id,
      approvedAt: row.approved_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    console.error('Failed to get pending job postings:', error);
    return [];
  }
}

/**
 * Get approved jobs visible to a student (campus-scoped)
 */
export async function getVisibleJobsForStudent(
  studentId: string,
  universityId: string
): Promise<JobPosting[]> {
  try {
    const pool = getPool();
    
    // Get active policies
    const policies = await getActivePolicies(universityId);
    
    // Get approved jobs for this university
    const result = await pool.query(`
      SELECT * FROM job_postings
      WHERE $1 = ANY(university_ids) AND status = 'approved'
      ORDER BY created_at DESC
    `, [universityId]);

    let jobs = result.rows.map(row => ({
      id: row.id,
      recruiterId: row.recruiter_id,
      roleId: row.role_id,
      title: row.title,
      description: row.description,
      universityIds: row.university_ids,
      status: row.status,
      placementCellApproverId: row.placement_cell_approver_id,
      approvedAt: row.approved_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    // Apply policy filters
    for (const policy of policies) {
      if (policy.policyType === 'visibility') {
        // Apply visibility rules
        jobs = jobs.filter(job => {
          // Check if job meets visibility criteria
          return true; // Simplified for now
        });
      }
    }

    return jobs;
  } catch (error) {
    console.error('Failed to get visible jobs:', error);
    return [];
  }
}

