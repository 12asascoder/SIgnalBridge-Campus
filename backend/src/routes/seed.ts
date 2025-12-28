/**
 * Seed Routes
 * For seeding demo data
 */

import { Router } from 'express';
import { initializeFirebase } from '../config/firebase.js';
import { initializeDatabase } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';

const router = Router();

/**
 * Seed demo data for a user
 * POST /api/seed/demo
 */
router.post('/demo', async (req, res, next) => {
  try {
    const { userId, role } = req.body;
    
    if (!userId || !role) {
      return res.status(400).json({ error: 'userId and role are required' });
    }

    let db;
    let pool = null;
    
    try {
      db = getFirestore();
    } catch (firestoreError: any) {
      console.warn('Firestore not available for seeding:', firestoreError.message);
      // Continue without Firestore - will use database only
    }

    try {
      if (hasDatabase()) {
        pool = getPool();
      }
    } catch (dbError) {
      console.warn('Database not available for seeding:', dbError);
    }

    if (!db && !pool) {
      // If neither Firestore nor database is available, return success anyway
      // Demo login will still work, just without seeded data
      return res.json({ 
        success: true, 
        message: 'Demo data seeding skipped (no database available). Demo login will still work.',
        warning: 'No database available for seeding'
      });
    }

    if (role === 'student') {
      // Seed skill evidence
      const skills = [
        { name: 'JavaScript', category: 'programming', strength: 0.9, count: 4 },
        { name: 'React', category: 'framework', strength: 0.85, count: 3 },
        { name: 'Node.js', category: 'backend', strength: 0.8, count: 3 },
        { name: 'TypeScript', category: 'programming', strength: 0.75, count: 2 },
        { name: 'SQL', category: 'database', strength: 0.7, count: 2 },
        { name: 'Git', category: 'tools', strength: 0.9, count: 4 },
        { name: 'Python', category: 'programming', strength: 0.7, count: 2 },
        { name: 'Data Structures', category: 'fundamentals', strength: 0.8, count: 3 },
        { name: 'Algorithms', category: 'fundamentals', strength: 0.75, count: 2 },
      ];

      const provenances = ['course', 'project', 'self_learning'];
      
      // Try to seed skill evidence
      if (db) {
        try {
          for (const skill of skills) {
            for (let i = 0; i < skill.count; i++) {
              const provenance = provenances[Math.floor(Math.random() * provenances.length)];
              const daysAgo = Math.floor(Math.random() * 120);
              const timestamp = new Date();
              timestamp.setDate(timestamp.getDate() - daysAgo);

              await db.collection('skill_evidence').add({
                studentId: userId,
                skillName: skill.name,
                skillCategory: skill.category,
                provenance,
                provenanceId: provenance === 'course' ? 'course_dsa_101' : `project_${skill.name.toLowerCase()}`,
                evidenceType: provenance === 'project' ? 'code_artifact' : 'task_trace',
                evidenceData: {
                  description: `${provenance === 'project' ? 'Project' : 'Course'} work demonstrating ${skill.name}`,
                  url: `https://github.com/${userId}/${skill.name.toLowerCase()}-project`,
                },
                timestamp,
                strength: skill.strength + (Math.random() * 0.1 - 0.05),
                verified: true,
              });
            }
          }
        } catch (firestoreError: any) {
          console.warn('Failed to seed skill evidence in Firestore:', firestoreError.message);
        }
      }

      // Create resume version
      const resumeId = `resume_${Date.now()}`;
      const resumeData = {
        id: resumeId,
        studentId: userId,
        versionNumber: 1,
        resumeData: {
          name: 'Student',
          email: 'student@example.com',
          summary: 'Experienced Software Engineer',
          skills: skills.map(s => s.name),
        },
        createdAt: new Date(),
      };

      if (db) {
        try {
          await db.collection('resume_versions').doc(resumeId).set(resumeData, { merge: true });
        } catch (firestoreError: any) {
          console.warn('Failed to store resume in Firestore:', firestoreError.message);
        }
      }

      if (pool) {
        try {
          await pool.query(`
            INSERT INTO resume_versions (id, student_id, version_number, resume_data, created_at)
            VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
            ON CONFLICT (id) DO NOTHING
          `, [resumeId, userId, 1, JSON.stringify(resumeData.resumeData)]);
        } catch (dbError) {
          console.warn('Failed to store resume in PostgreSQL:', dbError);
        }
      }
    }
    
    res.json({ success: true, message: 'Demo data seeded successfully' });
  } catch (error: any) {
    console.error('Failed to seed demo data:', error);
    // Don't fail the request - return success so demo login can continue
    res.json({ 
      success: false, 
      message: 'Demo data seeding had issues, but demo login will still work',
      error: error.message 
    });
  }
});

export default router;

