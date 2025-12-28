/**
 * Agent Orchestrator
 * Manages agent execution and coordination
 */

import { SkillDecayAgent } from '../../../agents/src/agents/skillDecay.js';
import { FailureAnalysisAgent } from '../../../agents/src/agents/failureAnalysis.js';
import { HiringBiasSimulationAgent } from '../../../agents/src/agents/hiringBias.js';
import { PlacementRiskForecastAgent } from '../../../agents/src/agents/placementRisk.js';

const agents = {
  SkillDecayAgent: new SkillDecayAgent(),
  FailureAnalysisAgent: new FailureAnalysisAgent(),
  HiringBiasSimulationAgent: new HiringBiasSimulationAgent(),
  PlacementRiskForecastAgent: new PlacementRiskForecastAgent(),
};

export async function triggerAgent(agentName: string, input: Record<string, any>): Promise<string> {
  const agent = agents[agentName as keyof typeof agents];
  
  if (!agent) {
    throw new Error(`Unknown agent: ${agentName}`);
  }

  // Execute agent asynchronously
  const executionPromise = agent.execute(input);
  
  // Return execution ID immediately (agent runs in background)
  executionPromise.catch(error => {
    console.error(`Agent ${agentName} execution failed:`, error);
  });

  const result = await executionPromise;
  return result.executionId;
}

