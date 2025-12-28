/**
 * FailureAnalysisAgent
 * Clusters misconception and recovery patterns
 */

import { getFirestore } from '../config/firebase.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export class FailureAnalysisAgent {
  async execute(input: { studentId?: string; skillName?: string } = {}) {
    const db = getFirestore();
    const executionId = `failure_${Date.now()}`;
    
    try {
      // Get failure attempts
      let failuresRef = db.collection('failure_attempts');
      
      if (input.studentId) {
        failuresRef = failuresRef.where('studentId', '==', input.studentId) as any;
      }
      if (input.skillName) {
        failuresRef = failuresRef.where('skillName', '==', input.skillName) as any;
      }

      const snapshot = await failuresRef.get();
      const failures = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      if (failures.length === 0) {
        return { executionId, clusters: [] };
      }

      // Use Gemini to cluster misconceptions
      const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
      
      const failureTexts = failures.map((f: any) => 
        `Skill: ${f.skillName}, Reason: ${f.failureReason}, Recovered: ${f.recoveryTimestamp ? 'Yes' : 'No'}`
      ).join('\n');

      const prompt = `Analyze these failure patterns and identify common misconception clusters:

${failureTexts}

Return JSON array of clusters: [{ pattern: string, count: number, examples: string[], recoveryRate: number }]`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      let jsonText = text.trim();
      if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      }
      
      const clusters = JSON.parse(jsonText);

      // Store clusters
      for (const cluster of clusters) {
        await db.collection('misconception_clusters').add({
          ...cluster,
          timestamp: new Date(),
          agentExecutionId: executionId,
        });
      }

      // Update failure attempts with cluster assignments
      for (const failure of failures) {
        const matchingCluster = clusters.find((c: any) => 
          failure.failureReason?.toLowerCase().includes(c.pattern.toLowerCase())
        );
        
        if (matchingCluster) {
          await db.collection('failure_attempts').doc(failure.id).update({
            misconceptionPattern: matchingCluster.pattern,
            clusterId: matchingCluster.pattern,
          });
        }
      }

      // Store execution result
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'FailureAnalysisAgent',
        agentName: 'FailureAnalysisAgent',
        executionId,
        input,
        output: {
          failuresAnalyzed: failures.length,
          clustersFound: clusters.length,
          clusters,
        },
        timestamp: new Date(),
        status: 'success',
      });

      return { executionId, clusters };
    } catch (error: any) {
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'FailureAnalysisAgent',
        agentName: 'FailureAnalysisAgent',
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
}

