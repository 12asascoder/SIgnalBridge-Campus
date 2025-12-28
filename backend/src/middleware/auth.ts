/**
 * Authentication Middleware
 * Verifies Firebase Auth tokens and attaches user info to request
 */

import { Request, Response, NextFunction } from 'express';
import { getAuth, getFirestore } from '../config/firebase.js';
import { getPool, hasDatabase } from '../config/database.js';
import { UserRole } from '../../../shared/types/index.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
  };
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    const demoUserId = req.headers['x-demo-user-id'] as string;
    
    // Handle demo users (no Firebase token needed)
    if (demoUserId && authHeader?.startsWith('Bearer demo_')) {
      // Demo user - get user from database/Firestore
      let user: any = null;
      
      if (hasDatabase()) {
        try {
          const pool = getPool();
          const result = await pool.query(
            'SELECT id, email, name, role FROM users WHERE id = $1',
            [demoUserId]
          );
          if (result.rows.length > 0) {
            user = result.rows[0];
          }
        } catch (dbError) {
          console.warn('Database query failed for demo user, using Firestore:', dbError);
        }
      }
      
      // Fallback to Firestore
      if (!user) {
        try {
          const db = getFirestore();
          const userDoc = await db.collection('users').doc(demoUserId).get();
          if (userDoc.exists) {
            const userData = userDoc.data();
            user = {
              id: userData?.id || demoUserId,
              email: userData?.email || `${demoUserId}@signalbridge.test`,
              name: userData?.name || 'Demo User',
              role: userData?.role || 'student',
            };
          } else {
            // Create demo user on the fly
            user = {
              id: demoUserId,
              email: `${demoUserId}@signalbridge.test`,
              name: demoUserId.includes('student') ? 'Demo Student' : demoUserId.includes('recruiter') ? 'Demo Recruiter' : 'Demo Placement',
              role: demoUserId.includes('student') ? 'student' : demoUserId.includes('recruiter') ? 'recruiter' : 'placement_cell',
            };
          }
        } catch (firestoreError) {
          // Create demo user on the fly if Firestore fails
          user = {
            id: demoUserId,
            email: `${demoUserId}@signalbridge.test`,
            name: demoUserId.includes('student') ? 'Demo Student' : demoUserId.includes('recruiter') ? 'Demo Recruiter' : 'Demo Placement',
            role: demoUserId.includes('student') ? 'student' : demoUserId.includes('recruiter') ? 'recruiter' : 'placement_cell',
          };
        }
      }
      
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as UserRole,
      };
      
      return next();
    }
    
    // Regular Firebase auth flow
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No authorization token provided' });
    }

    const token = authHeader.split('Bearer ')[1];
    
    // Skip Firebase verification for demo tokens
    if (token.startsWith('demo_')) {
      return res.status(401).json({ error: 'Invalid demo token format' });
    }
    
    const auth = getAuth();
    
    // Verify Firebase token
    const decodedToken = await auth.verifyIdToken(token);
    
    // Get user from database or Firestore
    let user: any = null;
    
    if (hasDatabase()) {
      try {
        const pool = getPool();
        const result = await pool.query(
          'SELECT id, email, name, role FROM users WHERE id = $1',
          [decodedToken.uid]
        );
        if (result.rows.length > 0) {
          user = result.rows[0];
        }
      } catch (dbError) {
        console.warn('Database query failed in auth middleware, using Firestore:', dbError);
      }
    }
    
    // Fallback to Firestore if database failed or not available
    if (!user) {
      try {
        const db = getFirestore();
        const userDoc = await db.collection('users').doc(decodedToken.uid).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          user = {
            id: userData?.id || decodedToken.uid,
            email: userData?.email || decodedToken.email || '',
            name: userData?.name || decodedToken.name || 'User',
            role: userData?.role || 'student',
          };
        }
      } catch (firestoreError) {
        console.warn('Firestore query failed in auth middleware:', firestoreError);
      }
    }
    
    // If still no user, create from token
    if (!user) {
      user = {
        id: decodedToken.uid,
        email: decodedToken.email || '',
        name: decodedToken.name || 'User',
        role: 'student' as UserRole,
      };
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
    };

    next();
  } catch (error: any) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Role-based access control middleware factory
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Allow demo users to bypass role check (they're identified by ID starting with 'demo_')
    const isDemoUser = req.user.id && req.user.id.startsWith('demo_');
    
    if (!isDemoUser && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

