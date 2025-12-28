/**
 * HiringBiasSimulationAgent
 * Runs counterfactual simulations to detect hiring bias
 */

import { getFirestore } from '../config/firebase.js';

export class HiringBiasSimulationAgent {
  async execute(input: { recruiterId: string; roleId: string } = {} as any) {
    const db = getFirestore();
    const executionId = `bias_${Date.now()}`;
    
    try {
      if (!input.recruiterId || !input.roleId) {
        throw new Error('recruiterId and roleId are required');
      }

      // Run simulations for all filter types
      // Note: This agent triggers simulations via API or directly calls the service
      // For now, we'll create simulation records that the backend will process
      const simulations = [];
      
      // Store simulation requests - backend will process them
      for (const simType of ['with_cgpa', 'without_cgpa', 'with_college', 'without_college'] as const) {
        try {
          const simId = `sim_${Date.now()}_${simType}`;
          await db.collection('hiring_simulation_requests').add({
            id: simId,
            recruiterId: input.recruiterId,
            roleId: input.roleId,
            simulationType: simType,
            status: 'pending',
            timestamp: new Date(),
          });
          
          simulations.push({
            id: simId,
            simulationType: simType,
            status: 'pending',
          });
        } catch (error) {
          console.warn(`Failed to create ${simType} simulation request:`, error);
        }
      }

      // Calculate aggregate bias metrics
      let totalFalseNegatives = 0;
      let totalFalsePositives = 0;
      let totalCandidates = 0;

      for (const sim of simulations) {
        for (const result of sim.results) {
          totalCandidates++;
          if (result.biasDelta > 0) totalFalseNegatives++;
          if (result.biasDelta < 0) totalFalsePositives++;
        }
      }

      const biasReport = {
        simulationsRun: simulations.length,
        totalCandidates,
        falseNegatives: totalFalseNegatives,
        falsePositives: totalFalsePositives,
        biasRate: totalCandidates > 0 ? (totalFalseNegatives + totalFalsePositives) / totalCandidates : 0,
        recommendations: this.generateRecommendations(simulations),
      };

      // Store execution result
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'HiringBiasSimulationAgent',
        agentName: 'HiringBiasSimulationAgent',
        executionId,
        input,
        output: biasReport,
        timestamp: new Date(),
        status: 'success',
      });

      return { executionId, biasReport };
    } catch (error: any) {
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'HiringBiasSimulationAgent',
        agentName: 'HiringBiasSimulationAgent',
        executionId,
        input,
        output: {},
        timestamp: new Date(),
        status: 'error',
        error: error.message,
      });
      throw error;
    }
  }

  private generateRecommendations(simulations: any[]): string[] {
    const recommendations: string[] = [];
    
    const cgpaSim = simulations.find(s => s.simulationType.includes('cgpa'));
    const collegeSim = simulations.find(s => s.simulationType.includes('college'));

    if (cgpaSim) {
      const falseNegs = cgpaSim.results.filter((r: any) => r.biasDelta > 0).length;
      if (falseNegs > 10) {
        recommendations.push(`Consider relaxing CGPA filter: ${falseNegs} qualified candidates excluded`);
      }
    }

    if (collegeSim) {
      const falseNegs = collegeSim.results.filter((r: any) => r.biasDelta > 0).length;
      if (falseNegs > 5) {
        recommendations.push(`College filter may be excluding qualified candidates: ${falseNegs} false negatives`);
      }
    }

    if (recommendations.length === 0) {
      recommendations.push('No significant bias detected in current hiring filters');
    }

    return recommendations;
  }
}

