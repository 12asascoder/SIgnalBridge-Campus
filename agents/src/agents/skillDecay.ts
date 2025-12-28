/**
 * SkillDecayAgent
 * Calculates decay-adjusted readiness scores for all students
 */

import { getFirestore } from '../config/firebase.js';
import { differenceInDays } from 'date-fns';

export class SkillDecayAgent {
  async execute(input: { studentId?: string; batch?: string } = {}) {
    const db = getFirestore();
    const executionId = `decay_${Date.now()}`;
    
    try {
      // Get students to process
      let studentIds: string[] = [];
      
      if (input.studentId) {
        studentIds = [input.studentId];
      } else if (input.batch) {
        // Get all students in batch from skill_evidence
        const evidenceRef = db.collection('skill_evidence');
        const snapshot = await evidenceRef.get();
        const uniqueStudentIds = new Set<string>();
        snapshot.docs.forEach(doc => {
          uniqueStudentIds.add(doc.data().studentId);
        });
        studentIds = Array.from(uniqueStudentIds);
      } else {
        // Process all students
        const evidenceRef = db.collection('skill_evidence');
        const snapshot = await evidenceRef.get();
        const uniqueStudentIds = new Set<string>();
        snapshot.docs.forEach(doc => {
          uniqueStudentIds.add(doc.data().studentId);
        });
        studentIds = Array.from(uniqueStudentIds);
      }

      const results = [];
      
      for (const studentId of studentIds) {
        // Get all unique skills for this student
        const skillsRef = db.collection('skill_evidence')
          .where('studentId', '==', studentId);
        const skillsSnapshot = await skillsRef.get();
        
        const uniqueSkills = new Set<string>();
        skillsSnapshot.docs.forEach(doc => {
          uniqueSkills.add(doc.data().skillName);
        });

        for (const skillName of uniqueSkills) {
          try {
            // Calculate skill signal with decay (inline implementation)
            const skillRef = db.collection('skill_evidence')
              .where('studentId', '==', studentId)
              .where('skillName', '==', skillName);
            const evidenceSnapshot = await skillRef.get();
            
            if (evidenceSnapshot.empty) continue;
            
            const evidences = evidenceSnapshot.docs.map(doc => doc.data());
            const baseStrength = evidences.reduce((sum: number, ev: any) => sum + (ev.strength || 0), 0) / evidences.length;
            const sortedByTime = evidences.sort((a: any, b: any) => 
              new Date(b.timestamp?.toDate?.() || b.timestamp).getTime() - 
              new Date(a.timestamp?.toDate?.() || a.timestamp).getTime()
            );
            const lastReinforced = new Date(sortedByTime[0].timestamp?.toDate?.() || sortedByTime[0].timestamp);
            const daysSinceReinforcement = differenceInDays(new Date(), lastReinforced);
            const halfLife = 90;
            const decayRate = Math.log(2) / halfLife;
            const decayFactor = Math.exp(-decayRate * daysSinceReinforcement);
            const currentStrength = baseStrength * decayFactor;
            
            const signal = {
              skillName,
              skillCategory: evidences[0]?.skillCategory || 'unknown',
              currentStrength: Math.max(0, Math.min(1, currentStrength)),
              baseStrength: Math.max(0, Math.min(1, baseStrength)),
              halfLife,
              lastReinforced,
              decayRate,
              evidenceCount: evidences.length,
              provenance: {
                course: evidences.filter((e: any) => e.provenance === 'course').length,
                project: evidences.filter((e: any) => e.provenance === 'project').length,
                self_learning: evidences.filter((e: any) => e.provenance === 'self_learning').length,
                company_task: evidences.filter((e: any) => e.provenance === 'company_task').length,
              },
            };
            
            // Store updated signal
            await db.collection('skill_signals')
              .doc(`${studentId}_${skillName}`)
              .set({
                studentId,
                skillName,
                ...signal,
                lastComputed: new Date(),
              }, { merge: true });

            results.push({
              studentId,
              skillName,
              currentStrength: signal.currentStrength,
              decayFactor: signal.currentStrength / (signal.baseStrength || 1),
            });
          } catch (error) {
            console.warn(`Failed to process ${studentId}/${skillName}:`, error);
          }
        }
      }

      // Store execution result
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'SkillDecayAgent',
        agentName: 'SkillDecayAgent',
        executionId,
        input,
        output: {
          processed: studentIds.length,
          signalsUpdated: results.length,
          results: results.slice(0, 10), // Store sample
        },
        timestamp: new Date(),
        status: 'success',
      });

      return { executionId, results };
    } catch (error: any) {
      await db.collection('agent_executions').doc(executionId).set({
        agentId: 'SkillDecayAgent',
        agentName: 'SkillDecayAgent',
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

