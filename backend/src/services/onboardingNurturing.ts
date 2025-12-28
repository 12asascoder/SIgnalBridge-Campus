/**
 * Post-Offer Nurturing Service
 * Onboarding quests and internal marketplace
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';

export interface OnboardingQuest {
  id: string;
  workflowId: string;
  questType: 'module' | 'webinar' | 'task' | 'meeting';
  title: string;
  description: string;
  contentUrl?: string;
  dueDate?: Date;
  completed: boolean;
  completedAt?: Date;
  points: number;
  createdAt: Date;
}

export interface PreJoiningInternship {
  id: string;
  companyId: string;
  workflowId: string;
  title: string;
  description: string;
  durationWeeks: number;
  stipend: number;
  startDate: Date;
  endDate: Date;
  status: 'open' | 'accepted' | 'completed' | 'cancelled';
  createdAt: Date;
}

/**
 * Create onboarding quest
 */
export async function createOnboardingQuest(
  quest: Omit<OnboardingQuest, 'id' | 'createdAt' | 'completed' | 'completedAt'>
): Promise<OnboardingQuest> {
  try {
    const pool = getPool();
    const questId = `quest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO onboarding_quests (
        id, workflow_id, quest_type, title, description, content_url, due_date, points, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      questId,
      quest.workflowId,
      quest.questType,
      quest.title,
      quest.description,
      quest.contentUrl || null,
      quest.dueDate || null,
      quest.points || 0,
    ]);

    return mapQuestRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to create onboarding quest:', error);
    throw error;
  }
}

/**
 * Complete onboarding quest
 */
export async function completeOnboardingQuest(questId: string): Promise<OnboardingQuest> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      UPDATE onboarding_quests
      SET completed = true, completed_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `, [questId]);

    return mapQuestRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to complete onboarding quest:', error);
    throw error;
  }
}

/**
 * Get onboarding quests for a workflow
 */
export async function getOnboardingQuests(workflowId: string): Promise<OnboardingQuest[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM onboarding_quests
      WHERE workflow_id = $1
      ORDER BY created_at ASC
    `, [workflowId]);

    return result.rows.map(mapQuestRow);
  } catch (error) {
    console.error('Failed to get onboarding quests:', error);
    return [];
  }
}

/**
 * Create pre-joining internship
 */
export async function createPreJoiningInternship(
  internship: Omit<PreJoiningInternship, 'id' | 'createdAt' | 'status'>
): Promise<PreJoiningInternship> {
  try {
    const pool = getPool();
    const internshipId = `internship_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO pre_joining_internships (
        id, company_id, workflow_id, title, description, duration_weeks, stipend,
        start_date, end_date, status, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open', CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      internshipId,
      internship.companyId,
      internship.workflowId,
      internship.title,
      internship.description,
      internship.durationWeeks,
      internship.stipend,
      internship.startDate,
      internship.endDate,
    ]);

    return mapInternshipRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to create pre-joining internship:', error);
    throw error;
  }
}

/**
 * Get available pre-joining internships for a student
 */
export async function getAvailableInternships(studentId: string): Promise<PreJoiningInternship[]> {
  try {
    const pool = getPool();
    
    // Get student's accepted offers
    const workflowsResult = await pool.query(`
      SELECT id FROM hiring_workflows
      WHERE student_id = $1 AND status = 'offer_accepted'
    `, [studentId]);

    const workflowIds = workflowsResult.rows.map((r: any) => r.id);

    if (workflowIds.length === 0) {
      return [];
    }

    const result = await pool.query(`
      SELECT * FROM pre_joining_internships
      WHERE workflow_id = ANY($1) AND status = 'open'
      ORDER BY created_at DESC
    `, [workflowIds]);

    return result.rows.map(mapInternshipRow);
  } catch (error) {
    console.error('Failed to get available internships:', error);
    return [];
  }
}

/**
 * Accept pre-joining internship
 */
export async function acceptPreJoiningInternship(internshipId: string): Promise<PreJoiningInternship> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      UPDATE pre_joining_internships
      SET status = 'accepted'
      WHERE id = $1
      RETURNING *
    `, [internshipId]);

    return mapInternshipRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to accept internship:', error);
    throw error;
  }
}

function mapQuestRow(row: any): OnboardingQuest {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    questType: row.quest_type,
    title: row.title,
    description: row.description,
    contentUrl: row.content_url,
    dueDate: row.due_date,
    completed: row.completed,
    completedAt: row.completed_at,
    points: row.points || 0,
    createdAt: row.created_at,
  };
}

function mapInternshipRow(row: any): PreJoiningInternship {
  return {
    id: row.id,
    companyId: row.company_id,
    workflowId: row.workflow_id,
    title: row.title,
    description: row.description,
    durationWeeks: row.duration_weeks,
    stipend: parseFloat(row.stipend) || 0,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdAt: row.created_at,
  };
}

