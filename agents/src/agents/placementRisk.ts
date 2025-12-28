/**
 * PlacementRiskForecastAgent
 * Predicts cohort placement risks and generates early warnings
 */

import { getFirestore } from '../config/firebase.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export class PlacementRiskForecastAgent {
  async execute(input: { collegeId: string; batch?: string } = {} as any) {
    const db = getFirestore();
    const executionId = `risk_${Date.now()}`;
    
    try {
      if (!input.collegeId) {
        throw new Error('collegeId is required');
      }

      // Get all roles
      const rolesSnapshot = await db.collection('roles').get();
      const roles = rolesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Get batches to analyze
      const batches = input.batch ? [input.batch] : ['2024', '2025', '2026']; // Default batches

      const forecasts = [];

      // Get existing cohort readiness data from Firestore
      for (const batch of batches) {
        for (const role of roles) {
          try {
            const cohortDoc = await db.collection('cohort_readiness')
              .doc(`${input.collegeId}_${batch}_${role.id}`)
              .get();
            
            let cohort: any = null;
            if (cohortDoc.exists) {
              cohort = cohortDoc.data();
            } else {
              // Create placeholder if doesn't exist
              cohort = {
                averageReadiness: 0.5,
                supplyGap: 0,
                riskLevel: 'medium',
                readyCount: 0,
                totalStudents: 0,
              };
            }

            // Predict future readiness (3 months ahead)
            const futureReadiness = await this.predictFutureReadiness(cohort, role.id);

            forecasts.push({
              batch,
              roleId: role.id,
              roleName: role.name,
              currentReadiness: cohort.averageReadiness || 0.5,
              predictedReadiness: futureReadiness,
              supplyGap: cohort.supplyGap || 0,
              riskLevel: cohort.riskLevel || 'medium',
              riskFactors: this.identifyRiskFactors(cohort, futureReadiness),
            });
          } catch (error) {
            console.warn(`Failed to forecast for ${batch}/${role.id}:`, error);
          }
        }
      }

      // Get existing early warnings
      const warningsSnapshot = await db.collection('early_warnings')
        .where('collegeId', '==', input.collegeId)
        .orderBy('timestamp', 'desc')
        .limit(20)
        .get();
      
      const warnings = warningsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Use Gemini to generate risk summary
      const riskSummary = await this.generateRiskSummary(forecasts, warnings);

      // Store execution result
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'PlacementRiskForecastAgent',
        agentName: 'PlacementRiskForecastAgent',
        executionId,
        input,
        output: {
          forecasts,
          warnings: warnings.length,
          riskSummary,
        },
        timestamp: new Date(),
        status: 'success',
      });

      return { executionId, forecasts, warnings, riskSummary };
    } catch (error: any) {
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'PlacementRiskForecastAgent',
        agentName: 'PlacementRiskForecastAgent',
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

  private async predictFutureReadiness(cohort: any, roleId: string): Promise<number> {
    // Simple linear projection based on current readiness and volatility
    // In production, would use time series forecasting
    const current = cohort.averageReadiness;
    const growthRate = 0.05; // Assume 5% improvement per month
    return Math.min(1, current * (1 + growthRate * 3)); // 3 months ahead
  }

  private identifyRiskFactors(cohort: any, futureReadiness: number): string[] {
    const factors: string[] = [];

    if (cohort.supplyGap < -10) {
      factors.push('Critical undersupply of ready candidates');
    }
    if (cohort.averageReadiness < 0.5) {
      factors.push('Low average readiness score');
    }
    if (futureReadiness < cohort.averageReadiness) {
      factors.push('Predicted decline in readiness');
    }
    if (cohort.readyCount < cohort.totalStudents * 0.2) {
      factors.push('Less than 20% of cohort ready');
    }

    return factors;
  }

  private async generateRiskSummary(forecasts: any[], warnings: any[]): Promise<string> {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const summaryData = {
      totalForecasts: forecasts.length,
      highRiskCount: forecasts.filter(f => f.riskLevel === 'high').length,
      warnings: warnings.length,
      criticalAlerts: warnings.filter((w: any) => w.severity === 'critical').length,
    };

    const prompt = `Generate a concise risk summary for placement cell:

Forecasts: ${JSON.stringify(summaryData)}
High-risk areas: ${forecasts.filter(f => f.riskLevel === 'high').map(f => f.roleName).join(', ')}

Provide 2-3 actionable recommendations.`;

    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      return 'Risk analysis completed. Review forecasts and warnings for details.';
    }
  }
}

