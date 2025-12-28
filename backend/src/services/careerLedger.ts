/**
 * Career Ledger Service
 * Immutable append-only career timeline with drift detection
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import type { CareerLedgerEntry, ResumeVersion } from '../../../shared/types/governance.js';

/**
 * Append entry to career ledger
 */
export async function appendToCareerLedger(
  entry: Omit<CareerLedgerEntry, 'id' | 'createdAt'>
): Promise<CareerLedgerEntry> {
  try {
    const pool = getPool();
    const entryId = `ledger_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Detect drift if resume update
    let driftDetected = false;
    let driftDetails = null;
    
    if (entry.eventType === 'resume_update' && entry.previousState) {
      driftDetails = detectResumeDrift(entry.previousState, entry.eventData);
      driftDetected = driftDetails !== null;
    }

    const result = await pool.query(`
      INSERT INTO career_ledger (
        id, student_id, event_type, event_data, previous_state, 
        agent_id, agent_reasoning, drift_detected, drift_details, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      entryId,
      entry.studentId,
      entry.eventType,
      JSON.stringify(entry.eventData),
      entry.previousState ? JSON.stringify(entry.previousState) : null,
      entry.agentId || null,
      entry.agentReasoning || null,
      driftDetected,
      driftDetails ? JSON.stringify(driftDetails) : null,
    ]);

    return {
      id: result.rows[0].id,
      studentId: result.rows[0].student_id,
      eventType: result.rows[0].event_type,
      eventData: typeof result.rows[0].event_data === 'string'
        ? JSON.parse(result.rows[0].event_data)
        : result.rows[0].event_data,
      previousState: result.rows[0].previous_state
        ? (typeof result.rows[0].previous_state === 'string'
            ? JSON.parse(result.rows[0].previous_state)
            : result.rows[0].previous_state)
        : undefined,
      agentId: result.rows[0].agent_id,
      agentReasoning: result.rows[0].agent_reasoning,
      driftDetected: result.rows[0].drift_detected,
      driftDetails: result.rows[0].drift_details
        ? (typeof result.rows[0].drift_details === 'string'
            ? JSON.parse(result.rows[0].drift_details)
            : result.rows[0].drift_details)
        : undefined,
      createdAt: result.rows[0].created_at,
    };
  } catch (error) {
    console.error('Failed to append to career ledger:', error);
    throw error;
  }
}

/**
 * Detect resume drift (inflation, deflation, contradiction)
 */
function detectResumeDrift(
  previousState: Record<string, any>,
  newState: Record<string, any>
): { field: string; oldValue: any; newValue: any; driftType: 'inflation' | 'deflation' | 'contradiction' } | null {
  const drifts: { field: string; oldValue: any; newValue: any; driftType: 'inflation' | 'deflation' | 'contradiction' }[] = [];

  // Check skill additions (potential inflation)
  const oldSkills = previousState.skills || [];
  const newSkills = newState.skills || [];
  const addedSkills = newSkills.filter((s: string) => !oldSkills.includes(s));
  if (addedSkills.length > 5) {
    drifts.push({
      field: 'skills',
      oldValue: oldSkills.length,
      newValue: newSkills.length,
      driftType: 'inflation',
    });
  }

  // Check experience changes
  const oldExp = previousState.experience || [];
  const newExp = newState.experience || [];
  if (newExp.length > oldExp.length) {
    // Check for contradictory dates
    for (const exp of newExp) {
      const oldExpItem = oldExp.find((e: any) => e.company === exp.company);
      if (oldExpItem && oldExpItem.endDate && exp.endDate && 
          new Date(exp.endDate) < new Date(oldExpItem.endDate)) {
        drifts.push({
          field: 'experience',
          oldValue: oldExpItem,
          newValue: exp,
          driftType: 'contradiction',
        });
      }
    }
  }

  // Check CGPA changes (deflation)
  if (previousState.cgpa && newState.cgpa && newState.cgpa < previousState.cgpa - 0.5) {
    drifts.push({
      field: 'cgpa',
      oldValue: previousState.cgpa,
      newValue: newState.cgpa,
      driftType: 'deflation',
    });
  }

  return drifts.length > 0 ? drifts[0] : null;
}

/**
 * Get career ledger for a student
 */
export async function getCareerLedger(
  studentId: string,
  limit: number = 100
): Promise<CareerLedgerEntry[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM career_ledger
      WHERE student_id = $1
      ORDER BY created_at DESC
      LIMIT $2
    `, [studentId, limit]);

    return result.rows.map(row => ({
      id: row.id,
      studentId: row.student_id,
      eventType: row.event_type,
      eventData: typeof row.event_data === 'string'
        ? JSON.parse(row.event_data)
        : row.event_data,
      previousState: row.previous_state
        ? (typeof row.previous_state === 'string'
            ? JSON.parse(row.previous_state)
            : row.previous_state)
        : undefined,
      agentId: row.agent_id,
      agentReasoning: row.agent_reasoning,
      driftDetected: row.drift_detected,
      driftDetails: row.drift_details
        ? (typeof row.drift_details === 'string'
            ? JSON.parse(row.drift_details)
            : row.drift_details)
        : undefined,
      createdAt: row.created_at,
    }));
  } catch (error) {
    console.error('Failed to get career ledger:', error);
    return [];
  }
}

/**
 * Create resume version
 */
export async function createResumeVersion(
  version: Omit<ResumeVersion, 'id' | 'createdAt'>
): Promise<ResumeVersion> {
  try {
    const pool = getPool();
    
    // Get previous version
    const prevResult = await pool.query(`
      SELECT * FROM resume_versions
      WHERE student_id = $1
      ORDER BY version_number DESC
      LIMIT 1
    `, [version.studentId]);

    const newVersionNumber = prevResult.rows.length > 0
      ? prevResult.rows[0].version_number + 1
      : 1;

    // Calculate diff if previous version exists
    let diffFromPrevious = undefined;
    if (prevResult.rows.length > 0) {
      const prevData = typeof prevResult.rows[0].resume_data === 'string'
        ? JSON.parse(prevResult.rows[0].resume_data)
        : prevResult.rows[0].resume_data;
      
      diffFromPrevious = calculateResumeDiff(prevData, version.resumeData);
    }

    const versionId = `resume_${version.studentId}_v${newVersionNumber}`;
    
    const result = await pool.query(`
      INSERT INTO resume_versions (
        id, student_id, version_number, resume_data, diff_from_previous, created_by, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      versionId,
      version.studentId,
      newVersionNumber,
      JSON.stringify(version.resumeData),
      diffFromPrevious ? JSON.stringify(diffFromPrevious) : null,
      version.createdBy,
    ]);

    // Log to career ledger
    await appendToCareerLedger({
      studentId: version.studentId,
      eventType: 'resume_update',
      eventData: version.resumeData,
      previousState: prevResult.rows.length > 0
        ? (typeof prevResult.rows[0].resume_data === 'string'
            ? JSON.parse(prevResult.rows[0].resume_data)
            : prevResult.rows[0].resume_data)
        : undefined,
      agentId: version.createdBy === 'agent' ? 'resume_agent' : undefined,
    });

    return {
      id: result.rows[0].id,
      studentId: result.rows[0].student_id,
      versionNumber: result.rows[0].version_number,
      resumeData: typeof result.rows[0].resume_data === 'string'
        ? JSON.parse(result.rows[0].resume_data)
        : result.rows[0].resume_data,
      diffFromPrevious: result.rows[0].diff_from_previous
        ? (typeof result.rows[0].diff_from_previous === 'string'
            ? JSON.parse(result.rows[0].diff_from_previous)
            : result.rows[0].diff_from_previous)
        : undefined,
      createdBy: result.rows[0].created_by,
      createdAt: result.rows[0].created_at,
    };
  } catch (error) {
    console.error('Failed to create resume version:', error);
    throw error;
  }
}

/**
 * Calculate diff between two resume versions
 */
function calculateResumeDiff(
  oldResume: Record<string, any>,
  newResume: Record<string, any>
): { added: Record<string, any>; removed: Record<string, any>; modified: Record<string, any> } {
  const added: Record<string, any> = {};
  const removed: Record<string, any> = {};
  const modified: Record<string, any> = {};

  // Compare skills
  const oldSkills = oldResume.skills || [];
  const newSkills = newResume.skills || [];
  const addedSkills = newSkills.filter((s: string) => !oldSkills.includes(s));
  const removedSkills = oldSkills.filter((s: string) => !newSkills.includes(s));
  if (addedSkills.length > 0) added.skills = addedSkills;
  if (removedSkills.length > 0) removed.skills = removedSkills;

  // Compare experience
  const oldExp = oldResume.experience || [];
  const newExp = newResume.experience || [];
  const addedExp = newExp.filter((e: any) => 
    !oldExp.find((oe: any) => oe.company === e.company && oe.startDate === e.startDate)
  );
  if (addedExp.length > 0) added.experience = addedExp;

  // Compare education
  if (JSON.stringify(oldResume.education) !== JSON.stringify(newResume.education)) {
    modified.education = { old: oldResume.education, new: newResume.education };
  }

  return { added, removed, modified };
}

/**
 * Get resume versions for a student
 */
export async function getResumeVersions(studentId: string): Promise<ResumeVersion[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM resume_versions
      WHERE student_id = $1
      ORDER BY version_number DESC
    `, [studentId]);

    return result.rows.map(row => ({
      id: row.id,
      studentId: row.student_id,
      versionNumber: row.version_number,
      resumeData: typeof row.resume_data === 'string'
        ? JSON.parse(row.resume_data)
        : row.resume_data,
      diffFromPrevious: row.diff_from_previous
        ? (typeof row.diff_from_previous === 'string'
            ? JSON.parse(row.diff_from_previous)
            : row.diff_from_previous)
        : undefined,
      createdBy: row.created_by,
      createdAt: row.created_at,
    }));
  } catch (error) {
    console.error('Failed to get resume versions:', error);
    return [];
  }
}

