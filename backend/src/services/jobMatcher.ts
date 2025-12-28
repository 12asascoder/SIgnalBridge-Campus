/**
 * Job Matching Service
 * Intelligently matches candidates to job descriptions using Gemini API
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';
import { getLatestResume, ParsedResume } from './resumeParser.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface JobMatch {
  id: string;
  studentId: string;
  jobPostingId: string;
  matchScore: number; // 0-1
  breakdown: {
    skillMatch: number; // 0-1
    experienceMatch: number; // 0-1
    educationMatch: number; // 0-1
    culturalFit: number; // 0-1
    overallFit: number; // 0-1
  };
  strengths: string[];
  gaps: Array<{
    requirement: string;
    importance: 'high' | 'medium' | 'low';
    suggestion: string;
  }>;
  recommendations: Array<{
    type: 'skill' | 'experience' | 'education' | 'certification' | 'project';
    action: string;
    priority: 'high' | 'medium' | 'low';
    impact: string;
  }>;
  aiAnalysis: {
    summary: string;
    whyGoodFit: string[];
    concerns: string[];
    improvementPath: string;
  };
  createdAt: Date;
}

export interface JobPosting {
  id: string;
  title: string;
  description: string;
  requirements: string[];
  preferredSkills: string[];
  minExperience?: number;
  education?: string;
  location?: string;
  companyName: string;
  recruiterId: string;
}

/**
 * Match a student's resume to a job posting
 */
export async function matchStudentToJob(
  studentId: string,
  jobPosting: JobPosting
): Promise<JobMatch> {
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
  
  // Get student's latest resume
  const resume = await getLatestResume(studentId);
  if (!resume) {
    throw new Error('No resume found for student. Please upload a resume first.');
  }
  
  const prompt = `Analyze how well this candidate matches the job requirements.

CANDIDATE RESUME:
${JSON.stringify(resume.structuredData, null, 2)}

EXTRACTED SKILLS:
${resume.extractedSkills.join(', ')}

JOB POSTING:
Title: ${jobPosting.title}
Company: ${jobPosting.companyName}
Description: ${jobPosting.description}
Requirements: ${jobPosting.requirements.join(', ')}
Preferred Skills: ${jobPosting.preferredSkills.join(', ')}

Perform a comprehensive matching analysis:

1. Calculate match scores (0-1) for:
   - Skill Match: How well do candidate's skills align with required/preferred skills?
   - Experience Match: Does candidate have relevant experience?
   - Education Match: Does candidate meet education requirements?
   - Cultural Fit: Based on experience descriptions and projects, how well would they fit?
   - Overall Fit: Weighted average of all factors

2. Identify:
   - Top 3-5 strengths (why they're a good fit)
   - Gaps (missing requirements) with:
     - Requirement name
     - Importance (high/medium/low)
     - Specific suggestion to address the gap

3. Provide actionable recommendations:
   - Type (skill/experience/education/certification/project)
   - Specific action to take
   - Priority (high/medium/low)
   - Expected impact on match score

4. AI Analysis:
   - Summary (2-3 sentences)
   - Why they're a good fit (3-5 bullet points)
   - Concerns (2-3 potential issues)
   - Improvement path (how to go from current match to 90%+ match)

Return JSON in this exact format:
{
  "matchScore": 0.75,
  "breakdown": {
    "skillMatch": 0.80,
    "experienceMatch": 0.70,
    "educationMatch": 0.85,
    "culturalFit": 0.75,
    "overallFit": 0.77
  },
  "strengths": [ ... ],
  "gaps": [
    {
      "requirement": "...",
      "importance": "high",
      "suggestion": "..."
    }
  ],
  "recommendations": [
    {
      "type": "skill",
      "action": "...",
      "priority": "high",
      "impact": "..."
    }
  ],
  "aiAnalysis": {
    "summary": "...",
    "whyGoodFit": [ ... ],
    "concerns": [ ... ],
    "improvementPath": "..."
  }
}`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text().trim();
    
    // Clean JSON response
    if (text.startsWith('```')) {
      text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    }
    
    const analysis = JSON.parse(text);
    
    const matchId = `match_${studentId}_${jobPosting.id}_${Date.now()}`;
    const now = new Date();
    
    const match: JobMatch = {
      id: matchId,
      studentId,
      jobPostingId: jobPosting.id,
      matchScore: analysis.matchScore || 0,
      breakdown: analysis.breakdown || {
        skillMatch: 0,
        experienceMatch: 0,
        educationMatch: 0,
        culturalFit: 0,
        overallFit: 0,
      },
      strengths: analysis.strengths || [],
      gaps: analysis.gaps || [],
      recommendations: analysis.recommendations || [],
      aiAnalysis: analysis.aiAnalysis || {
        summary: '',
        whyGoodFit: [],
        concerns: [],
        improvementPath: '',
      },
      createdAt: now,
    };
    
    // Save to Firestore
    const db = getFirestore();
    await db.collection('job_matches').doc(matchId).set({
      ...match,
      createdAt: now,
    });
    
    // Save to PostgreSQL if available
    if (hasDatabase()) {
      try {
        const pool = getPool();
        await pool.query(`
          INSERT INTO job_matches (
            id, student_id, job_posting_id, match_score, breakdown, strengths, gaps, recommendations, ai_analysis, created_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            match_score = $4,
            breakdown = $5,
            strengths = $6,
            gaps = $7,
            recommendations = $8,
            ai_analysis = $9
        `, [
          matchId,
          studentId,
          jobPosting.id,
          match.matchScore,
          JSON.stringify(match.breakdown),
          JSON.stringify(match.strengths),
          JSON.stringify(match.gaps),
          JSON.stringify(match.recommendations),
          JSON.stringify(match.aiAnalysis),
        ]);
      } catch (dbError) {
        console.warn('Failed to save job match to PostgreSQL:', dbError);
      }
    }
    
    return match;
  } catch (error: any) {
    console.error('Job matching error:', error);
    throw new Error(`Failed to match candidate to job: ${error.message}`);
  }
}

/**
 * Get all job matches for a student
 */
export async function getStudentJobMatches(studentId: string): Promise<JobMatch[]> {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('job_matches')
      .where('studentId', '==', studentId)
      .orderBy('matchScore', 'desc')
      .get();
    
    return snapshot.docs.map(doc => doc.data() as JobMatch);
  } catch (error) {
    console.error('Error fetching job matches:', error);
    return [];
  }
}

/**
 * Get all matches for a job posting (for recruiters)
 */
export async function getJobCandidateMatches(jobPostingId: string): Promise<Array<JobMatch & { studentName: string; studentEmail: string }>> {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('job_matches')
      .where('jobPostingId', '==', jobPostingId)
      .orderBy('matchScore', 'desc')
      .get();
    
    const matches = snapshot.docs.map(doc => doc.data() as JobMatch);
    
    // Enrich with student info
    const enrichedMatches = await Promise.all(
      matches.map(async (match) => {
        const userDoc = await db.collection('users').doc(match.studentId).get();
        const userData = userDoc.data();
        return {
          ...match,
          studentName: userData?.name || 'Unknown',
          studentEmail: userData?.email || '',
        };
      })
    );
    
    return enrichedMatches;
  } catch (error) {
    console.error('Error fetching job candidate matches:', error);
    return [];
  }
}

/**
 * Get top matching jobs for a student
 */
export async function getTopMatchingJobs(studentId: string, limit: number = 10): Promise<Array<JobMatch & { jobTitle: string; companyName: string }>> {
  try {
    const matches = await getStudentJobMatches(studentId);
    const topMatches = matches.slice(0, limit);
    
    // Enrich with job info
    const db = getFirestore();
    const enrichedMatches = await Promise.all(
      topMatches.map(async (match) => {
        // Try to get job from Firestore or database
        let jobTitle = 'Unknown Job';
        let companyName = 'Unknown Company';
        
        try {
          if (hasDatabase()) {
            const pool = getPool();
            const jobResult = await pool.query(`
              SELECT j.title, r.company_name
              FROM job_postings j
              LEFT JOIN recruiters r ON j.recruiter_id = r.user_id
              WHERE j.id = $1
            `, [match.jobPostingId]);
            
            if (jobResult.rows.length > 0) {
              jobTitle = jobResult.rows[0].title;
              companyName = jobResult.rows[0].company_name;
            }
          }
        } catch (error) {
          console.warn('Failed to fetch job details:', error);
        }
        
        return {
          ...match,
          jobTitle,
          companyName,
        };
      })
    );
    
    return enrichedMatches;
  } catch (error) {
    console.error('Error fetching top matching jobs:', error);
    return [];
  }
}

