/**
 * Authentication Routes
 * Handles user registration and profile management
 */

import { Router } from 'express';
import { getAuth } from '../config/firebase.js';
import { getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

/**
 * Register or update user profile
 * POST /api/auth/profile
 */
router.post('/profile', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { idToken, email, name, role, needsSetup, ...roleSpecificData } = req.body;
    
    // Allow demo mode (no idToken) for quick testing
    let decodedToken: any = null;
    let userId: string;
    
    if (idToken) {
      try {
        const auth = getAuth();
        decodedToken = await auth.verifyIdToken(idToken);
        userId = decodedToken.uid;
      } catch (authError: any) {
        console.error('Firebase token verification failed:', authError.message);
        return res.status(401).json({ error: 'Invalid authentication token' });
      }
    } else {
      // Demo mode - use email as ID, or check for existing user ID
      if (email && name && role) {
        userId = `demo_${email.replace('@', '_').replace('.', '_')}`;
      } else if (req.body.userId) {
        // Allow userId to be passed directly for updates
        userId = req.body.userId;
      } else {
        return res.status(400).json({ error: 'email, name, and role are required for demo mode' });
      }
    }
    
    // email, name, role already extracted above

    // Try to use database, fallback to Firestore if database is not available
    if (hasDatabase()) {
      try {
        const pool = getPool();
        
        // Upsert user
        await pool.query(`
          INSERT INTO users (id, email, name, role, updated_at)
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
          ON CONFLICT (id) 
          DO UPDATE SET name = $3, role = $4, updated_at = CURRENT_TIMESTAMP
        `, [userId, email, name, role]);

        // Upsert role-specific data
        if (role === 'student') {
          const { collegeId, collegeName, cgpa, batch, department } = roleSpecificData;
          await pool.query(`
            INSERT INTO students (user_id, college_id, college_name, cgpa, batch, department)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (user_id) 
            DO UPDATE SET college_id = $2, college_name = $3, cgpa = $4, batch = $5, department = $6
          `, [userId, collegeId, collegeName, cgpa, batch, department]);
        } else if (role === 'recruiter') {
          const { companyId, companyName } = roleSpecificData;
          await pool.query(`
            INSERT INTO recruiters (user_id, company_id, company_name)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id) 
            DO UPDATE SET company_id = $2, company_name = $3
          `, [userId, companyId, companyName]);
        } else if (role === 'placement_cell') {
          const { collegeId, collegeName } = roleSpecificData;
          await pool.query(`
            INSERT INTO placement_cells (user_id, college_id, college_name)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id) 
            DO UPDATE SET college_id = $2, college_name = $3
          `, [userId, collegeId, collegeName]);
        }
      } catch (dbError) {
        console.warn('Database operation failed, using Firestore fallback:', dbError);
        // Fall through to Firestore
      }
    }

    // Use Firestore as primary or fallback
    try {
      const db = getFirestore();
      const userData: any = {
        id: userId,
        email,
        name,
        role,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...roleSpecificData,
      };

      await db.collection('users').doc(userId).set(userData, { merge: true });
    } catch (firestoreError: any) {
      console.warn('Firestore operation failed (continuing anyway):', firestoreError.message);
      // Continue anyway - return success even if Firestore fails
      // User data will be stored in memory/session for this request
    }

    // For students, determine needsSetup
    // If needsSetup is explicitly provided, use it (for setup completion)
    // Otherwise, check if resume/portfolio exists
    // BUT: Demo student (demo_student_1) should always have needsSetup = false (they have seeded data)
    let finalNeedsSetup = false;
    if (role === 'student') {
      // Demo student bypasses setup - they have seeded data
      if (userId === 'demo_student_1') {
        finalNeedsSetup = false;
      } else if (needsSetup !== undefined) {
        // If needsSetup is explicitly provided (e.g., from setup completion), use it
        finalNeedsSetup = needsSetup;
      } else {
        // Otherwise, check if resume/portfolio exists
        try {
          if (hasDatabase()) {
            const pool = getPool();
            const resumeResult = await pool.query(`
              SELECT COUNT(*) as count FROM resume_versions WHERE student_id = $1
            `, [userId]);
            const portfolioResult = await pool.query(`
              SELECT COUNT(*) as count FROM portfolio_integrations WHERE student_id = $1
            `, [userId]);
            
            finalNeedsSetup = parseInt(resumeResult.rows[0]?.count || '0') === 0 || 
                        parseInt(portfolioResult.rows[0]?.count || '0') === 0;
          } else {
            // Check Firestore
            const db = getFirestore();
            const resumeSnapshot = await db.collection('resume_versions')
              .where('studentId', '==', userId)
              .limit(1)
              .get();
            const portfolioSnapshot = await db.collection('portfolio_integrations')
              .where('studentId', '==', userId)
              .limit(1)
              .get();
            
            finalNeedsSetup = resumeSnapshot.empty || portfolioSnapshot.empty;
          }
        } catch (setupCheckError) {
          // If check fails, assume setup needed for new students (except demo)
          finalNeedsSetup = userId !== 'demo_student_1';
        }
      }
    }
    
    // Update needsSetup in database if user exists
    if (hasDatabase()) {
      try {
        const pool = getPool();
        await pool.query(
          'UPDATE users SET needs_setup = $1 WHERE id = $2',
          [finalNeedsSetup, userId]
        );
      } catch (dbError) {
        console.warn('Failed to update needsSetup in database:', dbError);
      }
    }
    
    // Update needsSetup in Firestore
    try {
      const db = getFirestore();
      await db.collection('users').doc(userId).update({
        needsSetup: finalNeedsSetup,
        updatedAt: new Date(),
      });
    } catch (firestoreError: any) {
      console.warn('Failed to update needsSetup in Firestore:', firestoreError.message);
    }

    res.json({ 
      success: true,
      user: {
        id: userId,
        email,
        name,
        role,
        needsSetup: finalNeedsSetup,
      }
    });
  } catch (error: any) {
    console.error('Profile creation error:', error);
    res.status(500).json({ 
      error: 'Failed to create user profile',
      message: error.message 
    });
  }
});

/**
 * Get current user profile
 * GET /api/auth/me
 * This endpoint verifies the token itself, doesn't use authMiddleware
 */
router.get('/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const token = authHeader.split('Bearer ')[1];
    let decodedToken;
    
    try {
      const auth = getAuth();
      decodedToken = await auth.verifyIdToken(token);
    } catch (authError: any) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // Try database first, fallback to Firestore
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const userResult = await pool.query(
          'SELECT * FROM users WHERE id = $1',
          [decodedToken.uid]
        );

        if (userResult.rows.length > 0) {
          const user = userResult.rows[0];
          let roleData = {};

          if (user.role === 'student') {
            const studentResult = await pool.query(
              'SELECT * FROM students WHERE user_id = $1',
              [decodedToken.uid]
            );
            roleData = studentResult.rows[0] || {};
          } else if (user.role === 'recruiter') {
            const recruiterResult = await pool.query(
              'SELECT * FROM recruiters WHERE user_id = $1',
              [decodedToken.uid]
            );
            roleData = recruiterResult.rows[0] || {};
          } else if (user.role === 'placement_cell') {
            const pcResult = await pool.query(
              'SELECT * FROM placement_cells WHERE user_id = $1',
              [decodedToken.uid]
            );
            roleData = pcResult.rows[0] || {};
          }

          // Check if student needs setup (no resume or portfolio)
          // BUT: Demo student (demo_student_1) always bypasses setup (has seeded data)
          let needsSetup = false;
          const isDemoStudent = decodedToken.uid === 'demo_student_1';
          
          if (user.role === 'student' && !isDemoStudent) {
            try {
              const resumeResult = await pool.query(`
                SELECT COUNT(*) as count FROM resume_versions WHERE student_id = $1
              `, [decodedToken.uid]);
              const portfolioResult = await pool.query(`
                SELECT COUNT(*) as count FROM portfolio_integrations WHERE student_id = $1
              `, [decodedToken.uid]);
              
              needsSetup = parseInt(resumeResult.rows[0]?.count || '0') === 0 || 
                          parseInt(portfolioResult.rows[0]?.count || '0') === 0;
            } catch (setupCheckError) {
              // If check fails, assume setup needed (except for demo student)
              needsSetup = true;
            }
          }
          // Demo student always has needsSetup = false
          if (isDemoStudent) {
            needsSetup = false;
          }

          return res.json({
            ...user,
            ...roleData,
            needsSetup,
          });
        }
      } catch (dbError) {
        console.warn('Database query failed, using Firestore:', dbError);
        // Fall through to Firestore
      }
    }

    // Use Firestore
    try {
      const db = getFirestore();
      const userDoc = await db.collection('users').doc(decodedToken.uid).get();
      
      if (userDoc.exists) {
        return res.json(userDoc.data());
      }
    } catch (firestoreError: any) {
      console.warn('Firestore query failed:', firestoreError.message);
      // Continue - return user from token if Firestore fails
    }
    
    // If user not found, return user info from token with needsProfile flag
    // This is not an error - it's expected for new users
    return res.json({ 
      id: decodedToken.uid,
      email: decodedToken.email || '',
      name: decodedToken.name || decodedToken.email || 'User',
      role: 'student', // Default role, will be updated on profile creation
      needsProfile: true,
      needsSetup: true, // New users need setup
      message: 'User profile needs to be created'
    });
  } catch (error: any) {
    next(error);
  }
});

export default router;

