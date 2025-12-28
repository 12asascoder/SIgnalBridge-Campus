'use client'

import { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react'
import { User as FirebaseUser, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider, githubProvider } from './firebase'
import axios from 'axios'

interface User {
  id: string
  email: string
  name: string
  role: 'student' | 'recruiter' | 'placement_cell'
}

interface AuthContextType {
  user: User | null
  firebaseUser: FirebaseUser | null
  loading: boolean
  signInWithGoogle: (role?: 'student' | 'recruiter' | 'placement_cell', roleData?: any) => Promise<void>
  signInWithGithub: (role?: 'student' | 'recruiter' | 'placement_cell', roleData?: any) => Promise<void>
  signInWithDemo: (demoUser: User) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const isDemoUserRef = useRef(false) // Track if current user is a demo user

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setFirebaseUser(firebaseUser)
      
      // If demo user is logged in, don't override it
      if (isDemoUserRef.current && !firebaseUser) {
        // Demo user is logged in, don't fetch from backend
        setLoading(false)
        return
      }
      
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken()
          const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000, // 10 second timeout (increased from 5)
          })
          // If user needs profile, set user but mark as needing profile creation
          if (response.data.needsProfile) {
            // User exists in Firebase but not in backend - will be created on sign-in
            setUser(null)
            isDemoUserRef.current = false
          } else {
            setUser(response.data)
            isDemoUserRef.current = false
          }
        } catch (error: any) {
          // Handle network errors silently (backend not running)
          if (error.code === 'ERR_NETWORK' || 
              error.message?.includes('CONNECTION_REFUSED') || 
              error.code === 'ECONNREFUSED' ||
              error.code === 'ECONNABORTED' ||
              error.message?.includes('timeout')) {
            // Backend not available or timeout - that's okay, user can still use demo login
            // Don't log this as an error, don't clear user if it's a demo user
            if (!isDemoUserRef.current) {
              setUser(null)
            }
          } else if (error.response?.status === 404 || error.response?.status === 401) {
            // Expected errors for new users
            if (!isDemoUserRef.current) {
              setUser(null)
            }
          } else {
            // Only log unexpected errors (not timeouts)
            if (!error.message?.includes('timeout') && error.code !== 'ECONNABORTED') {
              console.error('Failed to fetch user profile:', error)
            }
            if (!isDemoUserRef.current) {
              setUser(null)
            }
          }
        }
      } else {
        // No Firebase user - if we have a demo user, keep it
        // Otherwise, clear user
        if (!isDemoUserRef.current) {
          setUser(null)
        }
      }
      
      setLoading(false)
    })

    return () => unsubscribe()
  }, []) // No dependencies - this effect should only run once

  const signInWithGoogle = async (role: 'student' | 'recruiter' | 'placement_cell' = 'student', roleData: any = {}) => {
    try {
      const result = await signInWithPopup(auth, googleProvider)
      const token = await result.user.getIdToken()
      
      // Register/update user profile
      try {
        // Prepare role-specific data
        let roleSpecificData: any = {};
        if (role === 'student') {
          roleSpecificData = {
            collegeId: roleData.collegeName || 'unknown',
            collegeName: roleData.collegeName || '',
            cgpa: roleData.cgpa ? parseFloat(roleData.cgpa) : null,
            batch: roleData.batch || '2024',
            department: roleData.department || '',
          };
        } else if (role === 'recruiter') {
          roleSpecificData = {
            companyId: roleData.companyName || 'unknown',
            companyName: roleData.companyName || '',
          };
        } else if (role === 'placement_cell') {
          roleSpecificData = {
            collegeId: roleData.placementCollegeName || 'unknown',
            collegeName: roleData.placementCollegeName || '',
          };
        }

        // Create profile with timeout
        await axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/profile`, {
          idToken: token,
          email: result.user.email,
          name: result.user.displayName || result.user.email || 'User',
          role: role,
          ...roleSpecificData,
        }, {
          timeout: 10000, // 10 second timeout
        })
        
        // After profile creation, fetch user data with retry
        let userData = null;
        try {
          const userResponse = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000,
          })
          userData = userResponse.data;
        } catch (fetchError: any) {
          // If fetch fails, create user data from Firebase
          console.warn('Failed to fetch user profile, using Firebase data:', fetchError.message);
          userData = {
            id: result.user.uid,
            email: result.user.email || '',
            name: result.user.displayName || result.user.email || 'User',
            role: role,
            needsSetup: role === 'student', // Students need setup
            ...roleSpecificData,
          };
        }
        
        // Set user state
        setUser(userData);
        return userData; // Return user data for redirect logic
      } catch (profileError: any) {
        // If profile creation fails, still allow sign-in with Firebase data
        console.warn('Profile creation had issues, but sign-in succeeded:', profileError.message);
        const fallbackUser = {
          id: result.user.uid,
          email: result.user.email || '',
          name: result.user.displayName || result.user.email || 'User',
          role: role,
          needsSetup: role === 'student', // Students need setup
        };
        setUser(fallbackUser);
        return fallbackUser;
      }
    } catch (error: any) {
      console.error('Google sign-in failed:', error)
      throw error
    }
  }

  const signInWithGithub = async (role: 'student' | 'recruiter' | 'placement_cell' = 'student', roleData: any = {}) => {
    try {
      const result = await signInWithPopup(auth, githubProvider)
      const token = await result.user.getIdToken()
      
      try {
        // Prepare role-specific data
        let roleSpecificData: any = {};
        if (role === 'student') {
          roleSpecificData = {
            collegeId: roleData.collegeName || 'unknown',
            collegeName: roleData.collegeName || '',
            cgpa: roleData.cgpa ? parseFloat(roleData.cgpa) : null,
            batch: roleData.batch || '2024',
            department: roleData.department || '',
          };
        } else if (role === 'recruiter') {
          roleSpecificData = {
            companyId: roleData.companyName || 'unknown',
            companyName: roleData.companyName || '',
          };
        } else if (role === 'placement_cell') {
          roleSpecificData = {
            collegeId: roleData.placementCollegeName || 'unknown',
            collegeName: roleData.placementCollegeName || '',
          };
        }

        // Create profile with timeout
        await axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/profile`, {
          idToken: token,
          email: result.user.email,
          name: result.user.displayName || result.user.email || 'User',
          role: role,
          ...roleSpecificData,
        }, {
          timeout: 10000, // 10 second timeout
        })
        
        // After profile creation, fetch user data with retry
        let userData = null;
        try {
          const userResponse = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000,
          })
          userData = userResponse.data;
        } catch (fetchError: any) {
          // If fetch fails, create user data from Firebase
          console.warn('Failed to fetch user profile, using Firebase data:', fetchError.message);
          userData = {
            id: result.user.uid,
            email: result.user.email || '',
            name: result.user.displayName || result.user.email || 'User',
            role: role,
            needsSetup: role === 'student', // Students need setup
            ...roleSpecificData,
          };
        }
        
        // Set user state
        setUser(userData);
        return userData; // Return user data for redirect logic
      } catch (profileError: any) {
        // If profile creation fails, still allow sign-in
        console.warn('Profile creation had issues, but sign-in succeeded:', profileError.message)
        const fallbackUser = {
          id: result.user.uid,
          email: result.user.email || '',
          name: result.user.displayName || result.user.email || 'User',
          role: role,
          needsSetup: role === 'student', // Students need setup
        };
        setUser(fallbackUser);
        return fallbackUser;
      }
    } catch (error: any) {
      console.error('Github sign-in failed:', error)
      throw error
    }
  }

  const signInWithDemo = async (demoUser: User) => {
    try {
      // For demo mode, we set the user directly without Firebase Auth
      // This allows quick testing without requiring Firebase setup
      // Mark as demo user first
      isDemoUserRef.current = true
      
      // Store demo user ID in localStorage for API calls
      if (typeof window !== 'undefined') {
        localStorage.setItem('demo_user_id', demoUser.id)
      }
      
      // For demo student, ensure needsSetup is false (they have seeded data)
      const userWithSetup = {
        ...demoUser,
        needsSetup: demoUser.id === 'demo_student_1' ? false : (demoUser as any).needsSetup,
      };
      
      setUser(userWithSetup)
      setFirebaseUser(null) // No Firebase user for demo mode
      setLoading(false) // Stop loading immediately for demo users
      
      // Try to register the user with the backend (non-blocking, no timeout)
      // Demo login works even if backend is down
      axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/auth/profile`, {
        email: demoUser.email,
        name: demoUser.name,
        role: demoUser.role,
        // Add role-specific data based on the demo user
        ...(demoUser.role === 'student' && {
          collegeName: 'Tech University',
          collegeId: 'college_tech',
          cgpa: 8.5,
          batch: '2024',
          department: 'Computer Science',
        }),
        ...(demoUser.role === 'recruiter' && {
          companyName: 'TechCorp',
          companyId: 'company_techcorp',
        }),
        ...(demoUser.role === 'placement_cell' && {
          collegeName: 'Tech University',
          collegeId: 'college_tech',
        }),
      }, {
        timeout: 5000, // 5 second timeout for profile creation
      }).then(() => {
        // If profile creation succeeds, try to seed demo data (especially for demo student)
        if (demoUser.id === 'demo_student_1') {
          // Seed demo data for demo student
          axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/seed/demo`, {
            userId: demoUser.id,
            role: demoUser.role,
          }, {
            timeout: 5000, // 5 second timeout for seeding
          }).catch(() => {
            // Silently fail - demo login should work even without seeded data
          })
        }
      }).catch(() => {
        // Backend not available - that's okay, demo login still works
        // Don't log this as it's expected when backend is down
      })
      
      return userWithSetup // Return user data with correct needsSetup flag
    } catch (error) {
      console.error('Demo sign-in failed:', error)
      throw error
    }
  }

  const logout = async () => {
    try {
      if (firebaseUser) {
        await signOut(auth)
      }
      isDemoUserRef.current = false // Reset demo user flag
      // Clear demo user ID from localStorage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('demo_user_id')
      }
      setUser(null)
      setFirebaseUser(null)
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  return (
    <AuthContext.Provider value={{ user, firebaseUser, loading, signInWithGoogle, signInWithGithub, signInWithDemo, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

// Demo users for quick login
export const DEMO_USERS = {
  student: {
    id: 'demo_student_1',
    email: 'student@signalbridge.test',
    name: 'Arnav Puggal',
    role: 'student' as const,
  },
  recruiter: {
    id: 'demo_recruiter_1',
    email: 'recruiter@signalbridge.test',
    name: 'John Recruiter',
    role: 'recruiter' as const,
  },
  placement_cell: {
    id: 'demo_placement_1',
    email: 'placement@signalbridge.test',
    name: 'Placement Coordinator',
    role: 'placement_cell' as const,
  },
}

