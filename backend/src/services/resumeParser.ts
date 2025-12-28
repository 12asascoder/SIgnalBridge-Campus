/**
 * Resume Parser Service
 * Parses resumes using Gemini API and extracts structured data
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface ParsedResume {
  id: string;
  studentId: string;
  version: number;
  rawText: string;
  structuredData: {
    personalInfo: {
      name: string;
      email: string;
      phone?: string;
      location?: string;
      linkedin?: string;
      github?: string;
      portfolio?: string;
    };
    education: Array<{
      degree: string;
      institution: string;
      field: string;
      startDate?: string;
      endDate?: string;
      gpa?: number;
      achievements?: string[];
    }>;
    experience: Array<{
      title: string;
      company: string;
      location?: string;
      startDate?: string;
      endDate?: string;
      description: string;
      achievements?: string[];
      technologies?: string[];
    }>;
    skills: Array<{
      category: string;
      items: string[];
      proficiency?: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    }>;
    projects: Array<{
      name: string;
      description: string;
      technologies?: string[];
      url?: string;
      startDate?: string;
      endDate?: string;
    }>;
    certifications?: Array<{
      name: string;
      issuer: string;
      date?: string;
      expiryDate?: string;
    }>;
    languages?: Array<{
      language: string;
      proficiency: string;
    }>;
  };
  extractedSkills: string[];
  analysis: {
    strengths: string[];
    weaknesses: string[];
    suggestions: string[];
    overallScore: number; // 0-1
    completeness: number; // 0-1
  };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Parse resume text using Gemini API
 */
export async function parseResume(
  studentId: string,
  resumeText: string,
  resumeVersion?: number
): Promise<ParsedResume> {
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
  
  const prompt = `Parse this resume and extract structured data. Return a comprehensive JSON object with all information.

Resume Text:
${resumeText}

Extract and structure:
1. Personal Information (name, email, phone, location, social links)
2. Education (degree, institution, field, dates, GPA, achievements)
3. Work Experience (title, company, location, dates, description, achievements, technologies used)
4. Skills (categorized by type: programming languages, frameworks, tools, soft skills, etc. with proficiency levels)
5. Projects (name, description, technologies, URLs, dates)
6. Certifications (name, issuer, dates)
7. Languages (language, proficiency level)

Also provide:
- List of all extracted skills (flattened)
- Analysis with:
  - Strengths (top 3-5 strong points)
  - Weaknesses (areas that need improvement)
  - Suggestions (actionable recommendations to improve the resume)
  - Overall Score (0-1, based on completeness, clarity, and market readiness)
  - Completeness Score (0-1, how complete the resume is)

Return JSON in this exact format:
{
  "personalInfo": { ... },
  "education": [ ... ],
  "experience": [ ... ],
  "skills": [ ... ],
  "projects": [ ... ],
  "certifications": [ ... ],
  "languages": [ ... ],
  "extractedSkills": [ ... ],
  "analysis": {
    "strengths": [ ... ],
    "weaknesses": [ ... ],
    "suggestions": [ ... ],
    "overallScore": 0.85,
    "completeness": 0.90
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
    
    const parsed = JSON.parse(text);
    
    // Get current version
    const db = getFirestore();
    const existingResumes = await db.collection('resume_versions')
      .where('studentId', '==', studentId)
      .orderBy('version', 'desc')
      .limit(1)
      .get();
    
    const nextVersion = resumeVersion || (existingResumes.empty ? 1 : (existingResumes.docs[0].data().version || 0) + 1);
    
    const resumeId = `resume_${studentId}_v${nextVersion}`;
    const now = new Date();
    
    const parsedResume: ParsedResume = {
      id: resumeId,
      studentId,
      version: nextVersion,
      rawText: resumeText,
      structuredData: {
        personalInfo: parsed.personalInfo || {},
        education: parsed.education || [],
        experience: parsed.experience || [],
        skills: parsed.skills || [],
        projects: parsed.projects || [],
        certifications: parsed.certifications || [],
        languages: parsed.languages || [],
      },
      extractedSkills: parsed.extractedSkills || [],
      analysis: parsed.analysis || {
        strengths: [],
        weaknesses: [],
        suggestions: [],
        overallScore: 0.5,
        completeness: 0.5,
      },
      createdAt: now,
      updatedAt: now,
    };
    
    // Save to Firestore
    await db.collection('resume_versions').doc(resumeId).set({
      ...parsedResume,
      createdAt: now,
      updatedAt: now,
    });
    
    // Save to PostgreSQL if available
    if (hasDatabase()) {
      try {
        const pool = getPool();
        // Use the existing schema with resume_data JSONB
        await pool.query(`
          INSERT INTO resume_versions (
            id, student_id, version_number, resume_data, created_at
          )
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            resume_data = $4
        `, [
          resumeId,
          studentId,
          nextVersion,
          JSON.stringify(parsedResume),
        ]);
      } catch (dbError) {
        console.warn('Failed to save resume to PostgreSQL:', dbError);
      }
    }
    
    return parsedResume;
  } catch (error: any) {
    console.error('Resume parsing error:', error);
    throw new Error(`Failed to parse resume: ${error.message}`);
  }
}

/**
 * Get latest parsed resume for a student
 */
export async function getLatestResume(studentId: string): Promise<ParsedResume | null> {
  try {
    // Try PostgreSQL first
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const result = await pool.query(`
          SELECT resume_data
          FROM resume_versions
          WHERE student_id = $1
          ORDER BY version_number DESC
          LIMIT 1
        `, [studentId]);
        
        if (result.rows.length > 0) {
          const resumeData = typeof result.rows[0].resume_data === 'string' 
            ? JSON.parse(result.rows[0].resume_data)
            : result.rows[0].resume_data;
          return resumeData as ParsedResume;
        }
      } catch (dbError) {
        console.warn('Failed to fetch resume from PostgreSQL:', dbError);
      }
    }
    
    // Fallback to Firestore
    const db = getFirestore();
    const snapshot = await db.collection('resume_versions')
      .where('studentId', '==', studentId)
      .orderBy('version', 'desc')
      .limit(1)
      .get();
    
    if (snapshot.empty) {
      return null;
    }
    
    return snapshot.docs[0].data() as ParsedResume;
  } catch (error) {
    console.error('Error fetching resume:', error);
    return null;
  }
}

/**
 * Get all resume versions for a student
 */
export async function getResumeVersions(studentId: string): Promise<ParsedResume[]> {
  try {
    // Try PostgreSQL first
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const result = await pool.query(`
          SELECT resume_data
          FROM resume_versions
          WHERE student_id = $1
          ORDER BY version_number DESC
        `, [studentId]);
        
        return result.rows.map(row => {
          const resumeData = typeof row.resume_data === 'string' 
            ? JSON.parse(row.resume_data)
            : row.resume_data;
          return resumeData as ParsedResume;
        });
      } catch (dbError) {
        console.warn('Failed to fetch resume versions from PostgreSQL:', dbError);
      }
    }
    
    // Fallback to Firestore
    const db = getFirestore();
    const snapshot = await db.collection('resume_versions')
      .where('studentId', '==', studentId)
      .orderBy('version', 'desc')
      .get();
    
    return snapshot.docs.map(doc => doc.data() as ParsedResume);
  } catch (error) {
    console.error('Error fetching resume versions:', error);
    return [];
  }
}

