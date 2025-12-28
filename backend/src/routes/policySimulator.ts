/**
 * Policy Simulator Routes
 * System-level features for testing and simulation
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  simulatePolicyImpact,
  stressTestAgents,
  calculateOverrideCost,
} from '../services/policySimulator.js';
import { getAgentGovernance } from '../services/agentOrchestration.js';

const router = Router();

/**
 * Simulate policy impact
 * POST /api/policy-simulator/simulate
 */
router.post('/simulate', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { universityId, policyConfig, policyType } = req.body;
    if (!universityId || !policyConfig || !policyType) {
      return res.status(400).json({ error: 'universityId, policyConfig, and policyType are required' });
    }

    const result = await simulatePolicyImpact(universityId, policyConfig, policyType);
    res.json({ result });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Stress test agent
 * POST /api/policy-simulator/stress-test
 */
router.post('/stress-test', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { agentId, testScenarios } = req.body;
    if (!agentId || !testScenarios || !Array.isArray(testScenarios)) {
      return res.status(400).json({ error: 'agentId and testScenarios array are required' });
    }

    const results = await stressTestAgents(agentId, testScenarios);
    res.json({ results });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Calculate override cost
 * GET /api/policy-simulator/override-cost/:agentId
 */
router.get('/override-cost/:agentId', requireRole('placement_cell'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { agentId } = req.params;
    const governance = await getAgentGovernance(agentId as any);
    
    const cost = await calculateOverrideCost(agentId, governance.overrideCount);
    res.json({ cost });
  } catch (error: any) {
    next(error);
  }
});

export default router;

