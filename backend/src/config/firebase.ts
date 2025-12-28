/**
 * Firebase Admin SDK Configuration
 * Used for Firestore (signals, events) and Auth verification
 */

import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

let firebaseApp: admin.app.App | null = null;

export async function initializeFirebase() {
  if (firebaseApp) {
    return firebaseApp;
  }

  try {
    // Initialize with service account or environment variables
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
    } else if (process.env.FIREBASE_PROJECT_ID) {
      // Initialize with project ID only - Auth will work, Firestore may need credentials
      firebaseApp = admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID
      });
      console.log('✅ Firebase Admin initialized (Auth enabled, Firestore may need credentials)');
    } else {
      // For local development, try application default credentials
      try {
        firebaseApp = admin.initializeApp();
        console.log('✅ Firebase Admin initialized with default credentials');
      } catch (defaultError) {
        console.warn('⚠️  Firebase default credentials not available, some features may not work');
        // Create a minimal app for Auth token verification
        firebaseApp = admin.initializeApp({
          projectId: 'signalbridge-4c7cb'
        }, 'default');
      }
    }

    return firebaseApp;
  } catch (error: any) {
    console.warn('⚠️  Firebase initialization had issues:', error.message);
    // Try to initialize with minimal config anyway
    try {
      firebaseApp = admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || 'signalbridge-4c7cb'
      }, 'fallback');
      console.log('✅ Firebase initialized with fallback config');
    } catch (fallbackError) {
      console.error('❌ Firebase initialization completely failed');
      throw fallbackError;
    }
    return firebaseApp;
  }
}

export function getFirestore() {
  if (!firebaseApp) {
    throw new Error('Firebase not initialized. Call initializeFirebase() first.');
  }
  try {
    return admin.firestore();
  } catch (error: any) {
    console.warn('Firestore not available:', error.message);
    throw error;
  }
}

export function hasFirestore() {
  try {
    return firebaseApp !== null && admin.firestore() !== null;
  } catch {
    return false;
  }
}

export function getAuth() {
  if (!firebaseApp) {
    throw new Error('Firebase not initialized. Call initializeFirebase() first.');
  }
  return admin.auth();
}

