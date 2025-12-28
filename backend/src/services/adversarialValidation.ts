/**
 * Adversarial Skill Validation Service
 * Uses Gemini to generate unseen task variants and evaluate process quality
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getFirestore } from '../config/firebase.js';
import { ValidationTask } from '../../../shared/types/index.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

/**
 * Generate adversarial validation task for a skill
 */
export async function generateValidationTask(
  studentId: string,
  skillName: string
): Promise<ValidationTask> {
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
  
  // Generate task variant prompt
  const prompt = `Generate a novel, unseen coding task to validate ${skillName} skills. 
The task should:
1. Test deep understanding, not memorization
2. Require problem-solving, not just syntax
3. Have multiple valid approaches
4. Be solvable in 30-60 minutes

Provide:
- Task description
- Expected evaluation criteria (process quality, approach quality)
- What to look for in the solution

Format as JSON with: { task: string, criteria: { processQuality: string, approachQuality: string } }`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Parse JSON response (handle markdown code blocks)
    let jsonText = text.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    }
    
    const parsed = JSON.parse(jsonText);
    
    const task: ValidationTask = {
      id: `val_${Date.now()}_${studentId}`,
      studentId,
      skillName,
      taskVariant: parsed.task,
      generatedBy: 'gemini',
      prompt,
      evaluationCriteria: {
        processQuality: 0, // Will be evaluated after completion
        timeToCorrection: 0,
        retryEntropy: 0,
        approachQuality: 0,
      },
      timestamp: new Date(),
      status: 'pending',
    };
    
    // Store task
    const db = getFirestore();
    await db.collection('validation_tasks').doc(task.id).set(task);
    
    return task;
  } catch (error) {
    console.error('Failed to generate validation task:', error);
    throw new Error('Failed to generate validation task');
  }
}

/**
 * Evaluate completed validation task
 */
export async function evaluateValidationTask(
  taskId: string,
  submission: {
    solution: string;
    timeSpent: number; // seconds
    retryCount: number;
    approach: string;
  }
): Promise<ValidationTask> {
  const db = getFirestore();
  const taskDoc = await db.collection('validation_tasks').doc(taskId).get();
  
  if (!taskDoc.exists) {
    throw new Error(`Task ${taskId} not found`);
  }
  
  const task = taskDoc.data() as ValidationTask;
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
  
  // Evaluate using Gemini
  const evaluationPrompt = `Evaluate this coding task submission:

Task: ${task.taskVariant}
Solution: ${submission.solution}
Time Spent: ${submission.timeSpent} seconds
Retry Count: ${submission.retryCount}
Approach Description: ${submission.approach}

Evaluate on:
1. Process Quality (0-1): How well-structured was the approach? Did they think before coding?
2. Approach Quality (0-1): Was the approach optimal? Creative? Efficient?
3. Time to Correction: How quickly did they identify and fix issues?
4. Retry Entropy (0-1): Did retries show learning or just random changes?

Return JSON: { processQuality: number, approachQuality: number, timeToCorrection: number, retryEntropy: number }`;

  try {
    const result = await model.generateContent(evaluationPrompt);
    const response = await result.response;
    const text = response.text();
    
    let jsonText = text.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    }
    
    const evaluation = JSON.parse(jsonText);
    
    // Calculate retry entropy (higher retries with no improvement = higher entropy)
    const retryEntropy = Math.min(1, submission.retryCount / 5);
    
    // Update task
    const updatedTask: ValidationTask = {
      ...task,
      evaluationCriteria: {
        processQuality: evaluation.processQuality || 0,
        timeToCorrection: evaluation.timeToCorrection || submission.timeSpent,
        retryEntropy: evaluation.retryEntropy || retryEntropy,
        approachQuality: evaluation.approachQuality || 0,
      },
      status: 'completed',
    };
    
    await db.collection('validation_tasks').doc(taskId).set(updatedTask);
    
    // Create skill evidence from validation
    if (updatedTask.evaluationCriteria.processQuality > 0.6) {
      await db.collection('skill_evidence').add({
        studentId: task.studentId,
        skillName: task.skillName,
        skillCategory: 'validation',
        provenance: 'self_learning',
        evidenceType: 'validation',
        evidenceData: {
          taskId: taskId,
          evaluation: updatedTask.evaluationCriteria,
        },
        timestamp: new Date(),
        strength: (updatedTask.evaluationCriteria.processQuality + 
                  updatedTask.evaluationCriteria.approachQuality) / 2,
        verified: true,
      });
      
      // Recompute signals
      const { recomputeSignals } = await import('./signalEngine.js');
      await recomputeSignals(task.studentId);
    }
    
    return updatedTask;
  } catch (error) {
    console.error('Failed to evaluate validation task:', error);
    throw new Error('Failed to evaluate validation task');
  }
}

