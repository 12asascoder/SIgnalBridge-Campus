/**
 * Agent Orchestration Service
 * Multi-agent system with governance, lifecycle, and controls
 */

import { getPool, hasDatabase } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import type { AgentExecution, AgentGovernance } from '../../../shared/types/governance.js';
import { triggerAgent } from '../agents/orchestrator.js';

// Agent definitions
export const AGENTS = {
  RESUME_AGENT: 'resume_agent',
  SKILL_VERIFICATION_AGENT: 'skill_verification_agent',
  JOB_MATCHING_AGENT: 'job_matching_agent',
  RECRUITER_HIRING_AGENT: 'recruiter_hiring_agent',
  PLACEMENT_GOVERNOR_AGENT: 'placement_governor_agent',
  SKILL_DECAY_AGENT: 'skill_decay_agent',
  FAILURE_ANALYSIS_AGENT: 'failure_analysis_agent',
  HIRING_BIAS_AGENT: 'hiring_bias_agent',
  PLACEMENT_RISK_AGENT: 'placement_risk_agent',
} as const;

export type AgentId = typeof AGENTS[keyof typeof AGENTS];

/**
 * Create agent execution record
 */
export async function createAgentExecution(
  execution: Omit<AgentExecution, 'id' | 'createdAt' | 'completedAt'>
): Promise<AgentExecution> {
  const executionId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const executionData: AgentExecution = {
    id: executionId,
    ...execution,
    status: execution.status || 'running',
    createdAt: new Date(),
  };
  
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      const result = await pool.query(`
        INSERT INTO agent_executions (
          id, agent_id, agent_name, execution_type, input_data, output_data,
          reasoning, status, cost_estimate, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
        RETURNING *
      `, [
        executionId,
        execution.agentId,
        execution.agentName,
        execution.executionType,
        JSON.stringify(execution.inputData),
        execution.outputData ? JSON.stringify(execution.outputData) : null,
        execution.reasoning || null,
        execution.status || 'running',
        execution.costEstimate || 0,
      ]);

      return mapExecutionRow(result.rows[0]);
    } catch (error) {
      console.warn('Database insert failed, using Firestore:', error);
    }
  }
  
  // Fallback to Firestore
  const db = getFirestore();
  await db.collection('agent_executions').doc(executionId).set({
    ...executionData,
    inputData: execution.inputData,
    outputData: execution.outputData,
  });
  
  return executionData;
}

/**
 * Update agent execution
 */
export async function updateAgentExecution(
  executionId: string,
  updates: Partial<Pick<AgentExecution, 'outputData' | 'reasoning' | 'status' | 'completedAt'>>
): Promise<AgentExecution> {
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      const result = await pool.query(`
        UPDATE agent_executions
        SET 
          output_data = COALESCE($1, output_data),
          reasoning = COALESCE($2, reasoning),
          status = COALESCE($3, status),
          completed_at = CASE WHEN $3 = 'completed' THEN CURRENT_TIMESTAMP ELSE completed_at END
        WHERE id = $4
        RETURNING *
      `, [
        updates.outputData ? JSON.stringify(updates.outputData) : null,
        updates.reasoning || null,
        updates.status || null,
        executionId,
      ]);

      if (result.rows.length > 0) {
        return mapExecutionRow(result.rows[0]);
      }
    } catch (error) {
      console.warn('Database update failed, using Firestore:', error);
    }
  }
  
  // Fallback to Firestore
  const db = getFirestore();
  const doc = await db.collection('agent_executions').doc(executionId).get();
  if (!doc.exists) {
    throw new Error(`Execution ${executionId} not found`);
  }
  
  const updateData: any = {};
  if (updates.outputData !== undefined) updateData.outputData = updates.outputData;
  if (updates.reasoning !== undefined) updateData.reasoning = updates.reasoning;
  if (updates.status !== undefined) {
    updateData.status = updates.status;
    if (updates.status === 'completed') updateData.completedAt = new Date();
  }
  
  await db.collection('agent_executions').doc(executionId).update(updateData);
  const updated = await db.collection('agent_executions').doc(executionId).get();
  return updated.data() as AgentExecution;
}

/**
 * Pause agent (placement cell control)
 */
export async function pauseAgent(
  agentId: AgentId,
  pausedBy: string,
  reason?: string
): Promise<void> {
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      await pool.query(`
        UPDATE agent_executions
        SET 
          status = 'paused',
          paused_by = $1
        WHERE agent_id = $2 AND status = 'running'
      `, [pausedBy, agentId]);
    } catch (error) {
      console.warn('Database update failed, using Firestore:', error);
    }
  }

  // Store governance state in Firestore
  const db = getFirestore();
  await db.collection('agent_governance').doc(agentId).set({
    agentId,
    isPaused: true,
    pausedBy,
    pausedAt: new Date(),
    pauseReason: reason,
  }, { merge: true });
}

/**
 * Resume agent
 */
export async function resumeAgent(agentId: AgentId): Promise<void> {
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      await pool.query(`
        UPDATE agent_executions
        SET status = 'running', paused_by = NULL
        WHERE agent_id = $1 AND status = 'paused'
      `, [agentId]);
    } catch (error) {
      console.warn('Database update failed, using Firestore:', error);
    }
  }

  // Update governance state in Firestore
  const db = getFirestore();
  await db.collection('agent_governance').doc(agentId).set({
    agentId,
    isPaused: false,
    pausedBy: null,
    pausedAt: null,
    pauseReason: null,
  }, { merge: true });
}

/**
 * Override agent decision (placement cell control)
 */
export async function overrideAgentDecision(
  executionId: string,
  overriddenBy: string,
  reason: string,
  overrideOutput: Record<string, any>
): Promise<AgentExecution> {
  let execution: AgentExecution;
  
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      const result = await pool.query(`
        UPDATE agent_executions
        SET 
          status = 'overridden',
          overridden_by = $1,
          override_reason = $2,
          output_data = $3,
          completed_at = CURRENT_TIMESTAMP
        WHERE id = $4
        RETURNING *
      `, [
        overriddenBy,
        reason,
        JSON.stringify(overrideOutput),
        executionId,
      ]);

      if (result.rows.length > 0) {
        execution = mapExecutionRow(result.rows[0]);
      } else {
        throw new Error('Execution not found');
      }
    } catch (error) {
      console.warn('Database update failed, using Firestore:', error);
      // Fall through to Firestore
    }
  }
  
  // Fallback to Firestore if database didn't work
  if (!execution) {
    const db = getFirestore();
    const doc = await db.collection('agent_executions').doc(executionId).get();
    if (!doc.exists) {
      throw new Error(`Execution ${executionId} not found`);
    }
    
    await db.collection('agent_executions').doc(executionId).update({
      status: 'overridden',
      overriddenBy,
      overrideReason: reason,
      outputData: overrideOutput,
      completedAt: new Date(),
    });
    
    const updated = await db.collection('agent_executions').doc(executionId).get();
    execution = updated.data() as AgentExecution;
  }

  // Track override in governance
  const db = getFirestore();
  const currentGov = await getAgentGovernance(execution.agentId);
  await db.collection('agent_governance').doc(execution.agentId).set({
    agentId: execution.agentId,
    overrideCount: (currentGov.overrideCount || 0) + 1,
    lastOverrideAt: new Date(),
  }, { merge: true });

  return execution;
}

/**
 * Get agent governance state
 */
export async function getAgentGovernance(agentId: AgentId): Promise<AgentGovernance> {
  try {
    const db = getFirestore();
    if (db) {
      const doc = await db.collection('agent_governance').doc(agentId).get();
      if (doc.exists) {
        const data = doc.data();
        return {
          agentId,
          agentName: getAgentName(agentId),
          isPaused: data?.isPaused || false,
          pausedBy: data?.pausedBy,
          pausedAt: data?.pausedAt?.toDate(),
          pauseReason: data?.pauseReason,
          overrideCount: data?.overrideCount || 0,
          lastOverrideAt: data?.lastOverrideAt?.toDate(),
          canOverride: true,
          requiresApproval: false,
        };
      }
    }

    // Default governance
    return {
      agentId,
      agentName: getAgentName(agentId),
      isPaused: false,
      overrideCount: 0,
      canOverride: true,
      requiresApproval: false,
    };
  } catch (error) {
    console.error('Failed to get agent governance:', error);
    return {
      agentId,
      agentName: getAgentName(agentId),
      isPaused: false,
      overrideCount: 0,
      canOverride: true,
      requiresApproval: false,
    };
  }
}

/**
 * Get all agent executions
 */
export async function getAgentExecutions(
  agentId?: AgentId,
  status?: AgentExecution['status'],
  limit: number = 100
): Promise<AgentExecution[]> {
  // Try database first
  if (hasDatabase()) {
    try {
      const pool = getPool();
      let query = 'SELECT * FROM agent_executions WHERE 1=1';
      const params: any[] = [];
      let paramIndex = 1;

      if (agentId) {
        query += ` AND agent_id = $${paramIndex++}`;
        params.push(agentId);
      }

      if (status) {
        query += ` AND status = $${paramIndex++}`;
        params.push(status);
      }

      query += ` ORDER BY created_at DESC LIMIT $${paramIndex++}`;
      params.push(limit);

      const result = await pool.query(query, params);
      return result.rows.map(mapExecutionRow);
    } catch (error) {
      console.warn('Database query failed, using Firestore:', error);
    }
  }
  
  // Fallback to Firestore
  const db = getFirestore();
  let query: any = db.collection('agent_executions');
  
  if (agentId) {
    query = query.where('agentId', '==', agentId);
  }
  if (status) {
    query = query.where('status', '==', status);
  }
  
  const snapshot = await query.orderBy('createdAt', 'desc').limit(limit).get();
  return snapshot.docs.map(doc => doc.data() as AgentExecution);
}

/**
 * Get agent name from ID
 */
function getAgentName(agentId: AgentId): string {
  const names: Record<AgentId, string> = {
    [AGENTS.RESUME_AGENT]: 'Resume Agent',
    [AGENTS.SKILL_VERIFICATION_AGENT]: 'Skill Verification Agent',
    [AGENTS.JOB_MATCHING_AGENT]: 'Job Matching Agent',
    [AGENTS.RECRUITER_HIRING_AGENT]: 'Recruiter Hiring Agent',
    [AGENTS.PLACEMENT_GOVERNOR_AGENT]: 'Placement Governor Agent',
    [AGENTS.SKILL_DECAY_AGENT]: 'Skill Decay Agent',
    [AGENTS.FAILURE_ANALYSIS_AGENT]: 'Failure Analysis Agent',
    [AGENTS.HIRING_BIAS_AGENT]: 'Hiring Bias Agent',
    [AGENTS.PLACEMENT_RISK_AGENT]: 'Placement Risk Agent',
  };
  return names[agentId] || agentId;
}

/**
 * Map database row to AgentExecution
 */
function mapExecutionRow(row: any): AgentExecution {
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: row.agent_name,
    executionType: row.execution_type,
    inputData: typeof row.input_data === 'string'
      ? JSON.parse(row.input_data)
      : row.input_data,
    outputData: row.output_data
      ? (typeof row.output_data === 'string'
          ? JSON.parse(row.output_data)
          : row.output_data)
      : undefined,
    reasoning: row.reasoning,
    status: row.status,
    pausedBy: row.paused_by,
    overriddenBy: row.overridden_by,
    overrideReason: row.override_reason,
    costEstimate: parseFloat(row.cost_estimate) || 0,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

