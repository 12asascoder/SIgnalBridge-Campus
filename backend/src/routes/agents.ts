/**
 * Agent Orchestration Routes
 * Multi-agent system with governance controls
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  createAgentExecution,
  updateAgentExecution,
  pauseAgent,
  resumeAgent,
  overrideAgentDecision,
  getAgentGovernance,
  getAgentExecutions,
  AGENTS,
} from '../services/agentOrchestration.js';
import { triggerAgent } from '../agents/orchestrator.js';

const router = Router();

/**
 * Get agent governance state
 * GET /api/agents/:agentId/governance
 */
router.get('/:agentId/governance', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { agentId } = req.params;
    const governance = await getAgentGovernance(agentId as any);
    res.json({ governance });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Pause agent
 * POST /api/agents/:agentId/pause
 */
router.post('/:agentId/pause', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { agentId } = req.params;
    const { reason } = req.body;

    await pauseAgent(agentId as any, req.user.id, reason);
    res.json({ success: true, message: 'Agent paused' });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Resume agent
 * POST /api/agents/:agentId/resume
 */
router.post('/:agentId/resume', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { agentId } = req.params;
    await resumeAgent(agentId as any);
    res.json({ success: true, message: 'Agent resumed' });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Override agent decision
 * POST /api/agents/executions/:executionId/override
 */
router.post('/executions/:executionId/override', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { executionId } = req.params;
    const { reason, overrideOutput } = req.body;

    if (!reason || !overrideOutput) {
      return res.status(400).json({ error: 'reason and overrideOutput are required' });
    }

    const execution = await overrideAgentDecision(executionId, req.user.id, reason, overrideOutput);
    res.json({ execution });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get agent executions
 * GET /api/agents/executions
 */
router.get('/executions', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const agentId = req.query.agentId as string;
    const status = req.query.status as string;
    const limit = parseInt(req.query.limit as string) || 100;

    const executions = await getAgentExecutions(
      agentId as any,
      status as any,
      limit
    );

    res.json({ executions });
  } catch (error: any) {
    next(error);
  }
});

/**
 * List all available agents
 * GET /api/agents
 */
router.get('/', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const agents = Object.values(AGENTS).map(agentId => ({
      id: agentId,
      name: agentId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      status: 'active', // Default status
    }));

    res.json({ agents });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Trigger an agent execution
 * POST /api/agents/trigger
 */
router.post('/trigger', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { agentName, input } = req.body;

    if (!agentName) {
      return res.status(400).json({ error: 'agentName is required' });
    }

    // Map agent names to agent IDs
    const agentIdMap: Record<string, typeof AGENTS[keyof typeof AGENTS]> = {
      'SkillDecayAgent': AGENTS.SKILL_DECAY_AGENT,
      'FailureAnalysisAgent': AGENTS.FAILURE_ANALYSIS_AGENT,
      'HiringBiasSimulationAgent': AGENTS.HIRING_BIAS_AGENT,
      'PlacementRiskForecastAgent': AGENTS.PLACEMENT_RISK_AGENT,
    };

    const agentId = agentIdMap[agentName] || AGENTS.SKILL_DECAY_AGENT;
    const actualAgentName = agentName;
    
    // Create execution record
    const execution = await createAgentExecution({
      agentId,
      agentName: actualAgentName,
      executionType: 'manual',
      inputData: input || {},
      status: 'running',
    });

    // Trigger agent asynchronously (don't await - let it run in background)
    triggerAgent(actualAgentName, input || {}).then(async (agentExecutionId) => {
      // Update execution when agent completes
      await updateAgentExecution(execution.id, {
        status: 'completed',
        reasoning: `Agent ${actualAgentName} completed successfully`,
        completedAt: new Date(),
      });
    }).catch(async (agentError: any) => {
      // Update execution with error
      await updateAgentExecution(execution.id, {
        status: 'failed',
        reasoning: `Agent execution failed: ${agentError.message}`,
        completedAt: new Date(),
      });
    });

    // Return immediately (agent runs in background)
    res.json({ 
      success: true, 
      executionId: execution.id,
      message: `Agent ${actualAgentName} triggered successfully` 
    });
  } catch (error: any) {
    next(error);
  }
});

export default router;
