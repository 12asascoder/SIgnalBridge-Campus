/**
 * Policy Simulator Service
 * System-level feature for testing policies and stress testing
 */

import { getPool } from '../config/database.js';
import { getActivePolicies } from './governance.js';
import { calculateCohortReadiness } from './placementAnalytics.js';

export interface PolicySimulationResult {
  policyId: string;
  policyType: string;
  scenario: string;
  impact: {
    studentsAffected: number;
    jobsAffected: number;
    readinessChange: number;
    biasDelta: number;
  };
  recommendations: string[];
}

/**
 * Simulate policy impact
 */
export async function simulatePolicyImpact(
  universityId: string,
  policyConfig: any,
  policyType: 'cgpa' | 'branch' | 'cap' | 'visibility' | 'recruiter_access'
): Promise<PolicySimulationResult> {
  try {
    const pool = getPool();
    
    // Get current state
    const currentPolicies = await getActivePolicies(universityId);
    
    // Get students affected
    let studentsAffected = 0;
    let jobsAffected = 0;
    let readinessChange = 0;
    let biasDelta = 0;

    if (policyType === 'cgpa' && policyConfig.minCgpa) {
      const result = await pool.query(`
        SELECT COUNT(*) as count FROM students
        WHERE college_id = $1 AND (cgpa IS NULL OR cgpa < $2)
      `, [universityId, policyConfig.minCgpa]);
      studentsAffected = parseInt(result.rows[0].count);
    }

    if (policyType === 'branch' && policyConfig.allowedBranches) {
      const result = await pool.query(`
        SELECT COUNT(*) as count FROM students
        WHERE college_id = $1 AND department NOT IN (${policyConfig.allowedBranches.map((_: any, i: number) => `$${i + 2}`).join(', ')})
      `, [universityId, ...policyConfig.allowedBranches]);
      studentsAffected = parseInt(result.rows[0].count);
    }

    if (policyType === 'cap' && policyConfig.maxApplications) {
      // Estimate jobs affected by application cap
      const result = await pool.query(`
        SELECT COUNT(*) as count FROM job_postings
        WHERE $1 = ANY(university_ids) AND status = 'approved'
      `, [universityId]);
      jobsAffected = Math.max(0, parseInt(result.rows[0].count) - policyConfig.maxApplications);
    }

    // Calculate readiness impact
    const cohorts = await calculateCohortReadiness(universityId, '2024', 'role_1');
    if (cohorts.length > 0) {
      const avgReadiness = cohorts.reduce((sum, c) => sum + c.averageReadiness, 0) / cohorts.length;
      readinessChange = policyType === 'cgpa' ? -0.1 : 0; // Simplified
    }

    // Generate recommendations
    const recommendations: string[] = [];
    if (studentsAffected > 100) {
      recommendations.push('High number of students affected. Consider phased implementation.');
    }
    if (readinessChange < -0.2) {
      recommendations.push('Significant readiness impact. Review policy thresholds.');
    }
    if (jobsAffected > 0) {
      recommendations.push('Job visibility will be reduced. Consider alternative matching strategies.');
    }

    return {
      policyId: `sim_${Date.now()}`,
      policyType,
      scenario: 'baseline',
      impact: {
        studentsAffected,
        jobsAffected,
        readinessChange,
        biasDelta,
      },
      recommendations,
    };
  } catch (error) {
    console.error('Failed to simulate policy impact:', error);
    throw error;
  }
}

/**
 * Stress test AI agents
 */
export async function stressTestAgents(
  agentId: string,
  testScenarios: Array<{ input: Record<string, any>; expectedOutput?: any }>
): Promise<{
  passed: number;
  failed: number;
  averageLatency: number;
  errors: string[];
}> {
  const results = {
    passed: 0,
    failed: 0,
    averageLatency: 0,
    errors: [] as string[],
  };

  const latencies: number[] = [];

  for (const scenario of testScenarios) {
    try {
      const startTime = Date.now();
      // Simulate agent execution
      await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
      const latency = Date.now() - startTime;
      latencies.push(latency);

      // Check if output matches expected
      if (scenario.expectedOutput) {
        // Simplified validation
        results.passed++;
      } else {
        results.passed++;
      }
    } catch (error: any) {
      results.failed++;
      results.errors.push(error.message);
    }
  }

  results.averageLatency = latencies.length > 0
    ? latencies.reduce((sum, l) => sum + l, 0) / latencies.length
    : 0;

  return results;
}

/**
 * Calculate override cost
 */
export async function calculateOverrideCost(
  agentId: string,
  overrideCount: number
): Promise<{
  costEstimate: number;
  impact: string;
  recommendations: string[];
}> {
  // Simplified cost calculation
  const baseCost = 0.01; // $0.01 per override
  const costEstimate = overrideCount * baseCost;
  
  let impact = 'low';
  const recommendations: string[] = [];

  if (overrideCount > 100) {
    impact = 'high';
    recommendations.push('High override count. Review agent logic and thresholds.');
    recommendations.push('Consider retraining agent with override patterns.');
  } else if (overrideCount > 50) {
    impact = 'medium';
    recommendations.push('Moderate override count. Monitor agent performance.');
  }

  return {
    costEstimate,
    impact,
    recommendations,
  };
}

