/**
 * Automated Feedback Loop Service
 * Interviewer scorecards and personalized rejection reports
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface InterviewScorecard {
  id: string;
  workflowId: string;
  interviewerId: string;
  roundNumber: number;
  skillTags: Array<{ skill: string; rating: number }>;
  overallRating: number;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  recommendation: 'hire' | 'maybe' | 'reject';
  createdAt: Date;
}

/**
 * Create interview scorecard (required before moving to next candidate)
 */
export async function createInterviewScorecard(
  scorecard: Omit<InterviewScorecard, 'id' | 'createdAt'>
): Promise<InterviewScorecard> {
  try {
    const pool = getPool();
    
    // Validate: Must have at least 3 skill tags
    if (!scorecard.skillTags || scorecard.skillTags.length < 3) {
      throw new Error('At least 3 skill tags are required');
    }

    const scorecardId = `scorecard_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO interview_scorecards (
        id, workflow_id, interviewer_id, round_number, skill_tags,
        overall_rating, feedback, strengths, weaknesses, recommendation, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      scorecardId,
      scorecard.workflowId,
      scorecard.interviewerId,
      scorecard.roundNumber,
      JSON.stringify(scorecard.skillTags),
      scorecard.overallRating,
      scorecard.feedback,
      scorecard.strengths,
      scorecard.weaknesses,
      scorecard.recommendation,
    ]);

    // Update workflow with interview feedback
    await pool.query(`
      UPDATE hiring_workflows
      SET interview_feedback = COALESCE(interview_feedback, '[]'::jsonb) || $1::jsonb
      WHERE id = $2
    `, [
      JSON.stringify([{
        round: scorecard.roundNumber,
        interviewer: scorecard.interviewerId,
        feedback: scorecard.feedback,
        rating: scorecard.overallRating,
        timestamp: new Date(),
      }]),
      scorecard.workflowId,
    ]);

    return mapScorecardRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to create interview scorecard:', error);
    throw error;
  }
}

/**
 * Generate personalized rejection report using AI
 */
export async function generateRejectionReport(
  workflowId: string,
  studentId: string,
  rejectionReason: string,
  scorecards: InterviewScorecard[]
): Promise<{
  id: string;
  workflowId: string;
  studentId: string;
  rejectionReason: string;
  skillAnalysis: {
    topSkills: Array<{ skill: string; score: number }>;
    weakSkills: Array<{ skill: string; score: number }>;
    recommendations: string[];
  };
  improvementCourses: Array<{ name: string; platform: string; url?: string }>;
}> {
  try {
    const pool = getPool();
    
    // Aggregate skill scores from all scorecards
    const skillScores: Record<string, { total: number; count: number }> = {};
    
    scorecards.forEach(scorecard => {
      scorecard.skillTags.forEach(tag => {
        if (!skillScores[tag.skill]) {
          skillScores[tag.skill] = { total: 0, count: 0 };
        }
        skillScores[tag.skill].total += tag.rating;
        skillScores[tag.skill].count += 1;
      });
    });

    // Calculate averages
    const skillAverages = Object.entries(skillScores).map(([skill, data]) => ({
      skill,
      score: data.total / data.count,
    }));

    // Sort by score
    skillAverages.sort((a, b) => b.score - a.score);
    
    const topSkills = skillAverages.slice(0, 3);
    const weakSkills = skillAverages.slice(-3).reverse();

    // Generate AI recommendations
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const prompt = `Based on the interview feedback, generate personalized improvement recommendations for a student.

Rejection Reason: ${rejectionReason}
Top Skills: ${topSkills.map(s => `${s.skill} (${s.score.toFixed(2)})`).join(', ')}
Weak Skills: ${weakSkills.map(s => `${s.skill} (${s.score.toFixed(2)})`).join(', ')}

Provide 3 specific course recommendations with platform names. Format as JSON:
{
  "recommendations": ["specific actionable advice"],
  "courses": [
    {"name": "Course Name", "platform": "Platform", "reason": "Why this helps"}
  ]
}`;

    const aiResult = await model.generateContent(prompt);
    const aiResponse = aiResult.response.text();
    
    // Parse AI response (simplified - in production, use proper JSON parsing)
    let recommendations: string[] = [];
    let courses: Array<{ name: string; platform: string; url?: string }> = [];
    
    try {
      const parsed = JSON.parse(aiResponse);
      recommendations = parsed.recommendations || [];
      courses = parsed.courses || [];
    } catch {
      // Fallback if AI doesn't return JSON
      recommendations = [
        `Focus on improving ${weakSkills[0]?.skill || 'weak areas'}`,
        'Practice system design and problem-solving',
        'Build projects to demonstrate skills',
      ];
      courses = [
        { name: 'System Design Course', platform: 'Coursera' },
        { name: 'Data Structures & Algorithms', platform: 'LeetCode' },
        { name: 'Full Stack Development', platform: 'Udemy' },
      ];
    }

    const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    await pool.query(`
      INSERT INTO rejection_reports (
        id, workflow_id, student_id, rejection_reason, skill_analysis, improvement_courses, ai_generated, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, true, CURRENT_TIMESTAMP)
    `, [
      reportId,
      workflowId,
      studentId,
      rejectionReason,
      JSON.stringify({
        topSkills,
        weakSkills,
        recommendations,
      }),
      JSON.stringify(courses),
    ]);

    return {
      id: reportId,
      workflowId,
      studentId,
      rejectionReason,
      skillAnalysis: {
        topSkills,
        weakSkills,
        recommendations,
      },
      improvementCourses: courses,
    };
  } catch (error) {
    console.error('Failed to generate rejection report:', error);
    throw error;
  }
}

/**
 * Get rejection report for a student
 */
export async function getRejectionReport(workflowId: string): Promise<any> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM rejection_reports WHERE workflow_id = $1
    `, [workflowId]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      workflowId: row.workflow_id,
      studentId: row.student_id,
      rejectionReason: row.rejection_reason,
      skillAnalysis: row.skill_analysis
        ? (typeof row.skill_analysis === 'string' ? JSON.parse(row.skill_analysis) : row.skill_analysis)
        : null,
      improvementCourses: row.improvement_courses
        ? (typeof row.improvement_courses === 'string' ? JSON.parse(row.improvement_courses) : row.improvement_courses)
        : [],
      aiGenerated: row.ai_generated,
      createdAt: row.created_at,
    };
  } catch (error) {
    console.error('Failed to get rejection report:', error);
    return null;
  }
}

function mapScorecardRow(row: any): InterviewScorecard {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    interviewerId: row.interviewer_id,
    roundNumber: row.round_number,
    skillTags: row.skill_tags
      ? (typeof row.skill_tags === 'string' ? JSON.parse(row.skill_tags) : row.skill_tags)
      : [],
    overallRating: parseFloat(row.overall_rating) || 0,
    feedback: row.feedback,
    strengths: row.strengths || [],
    weaknesses: row.weaknesses || [],
    recommendation: row.recommendation,
    createdAt: row.created_at,
  };
}

