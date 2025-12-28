'use client'

import { useState } from 'react'
import { useAuth, DEMO_USERS } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginPage() {
  const { signInWithGoogle, signInWithGithub, signInWithDemo } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showDemoLogin, setShowDemoLogin] = useState(false)
  const [selectedRole, setSelectedRole] = useState<'student' | 'recruiter' | 'placement_cell'>('student')
  const [roleSpecificData, setRoleSpecificData] = useState({
    // Student
    collegeId: '',
    collegeName: '',
    cgpa: '',
    batch: '',
    department: '',
    // Recruiter
    companyId: '',
    companyName: '',
    // Placement Cell
    placementCollegeId: '',
    placementCollegeName: '',
  })

  const handleGoogleSignIn = async () => {
    setLoading(true)
    try {
      const userData = await signInWithGoogle(selectedRole, roleSpecificData)
      
      // Wait a bit for state to update, then redirect
      setTimeout(() => {
        // For students: ALWAYS redirect to setup first (unless demo student)
        // Demo student bypasses setup and goes directly to dashboard
        if (userData?.role === 'student') {
          if (userData?.id === 'demo_student_1') {
            // Demo student goes directly to dashboard (has seeded data)
            router.push('/dashboard/student')
          } else if (userData?.needsSetup) {
            // New students MUST complete setup first
            router.push('/setup')
          } else {
            // Student with completed setup
            router.push('/dashboard/student')
          }
        } else if (userData?.role === 'recruiter') {
          router.push('/dashboard/recruiter')
        } else if (userData?.role === 'placement_cell') {
          router.push('/dashboard/placement')
        } else {
          router.push('/')
        }
      }, 500) // Small delay to ensure state is set
    } catch (error) {
      console.error('Sign in failed:', error)
      setLoading(false)
    }
  }

  const handleGithubSignIn = async () => {
    setLoading(true)
    try {
      const userData = await signInWithGithub(selectedRole, roleSpecificData)
      
      // Wait a bit for state to update, then redirect
      setTimeout(() => {
        // For students: ALWAYS redirect to setup first (unless demo student)
        // Demo student bypasses setup and goes directly to dashboard
        if (userData?.role === 'student') {
          if (userData?.id === 'demo_student_1') {
            // Demo student goes directly to dashboard (has seeded data)
            router.push('/dashboard/student')
          } else if (userData?.needsSetup) {
            // New students MUST complete setup first
            router.push('/setup')
          } else {
            // Student with completed setup
            router.push('/dashboard/student')
          }
        } else if (userData?.role === 'recruiter') {
          router.push('/dashboard/recruiter')
        } else if (userData?.role === 'placement_cell') {
          router.push('/dashboard/placement')
        } else {
          router.push('/')
        }
      }, 500) // Small delay to ensure state is set
    } catch (error) {
      console.error('Sign in failed:', error)
      setLoading(false)
    }
  }

  const handleDemoLogin = async (role: 'student' | 'recruiter' | 'placement_cell') => {
    setLoading(true)
    try {
      const demoUser = DEMO_USERS[role]
      await signInWithDemo(demoUser)
      router.push('/')
    } catch (error) {
      console.error('Demo login failed:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative py-12 px-4">
      <div className="glass-strong p-10 rounded-3xl shadow-2xl w-full max-w-lg border border-white/20 backdrop-blur-xl scale-in">
        <div className="text-center mb-10">
          <Link href="/" className="inline-block mb-6">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                <span className="text-white font-bold text-xl">S</span>
              </div>
              <h1 className="text-5xl font-bold nebula-text">
                SignalBridge
              </h1>
            </div>
          </Link>
          <p className="text-gray-300 text-lg">Campus Employability Signal Infrastructure</p>
        </div>

        {/* Role Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-300 mb-3">
            I am a:
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setSelectedRole('student')}
              className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                selectedRole === 'student'
                  ? 'bg-gradient-to-r from-cosmos-500 to-stellar-500 text-white shadow-lg stellar-glow'
                  : 'glass text-gray-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              Student
            </button>
            <button
              onClick={() => setSelectedRole('recruiter')}
              className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                selectedRole === 'recruiter'
                  ? 'bg-gradient-to-r from-nebula-500 to-cosmos-500 text-white shadow-lg stellar-glow'
                  : 'glass text-gray-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              Recruiter
            </button>
            <button
              onClick={() => setSelectedRole('placement_cell')}
              className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                selectedRole === 'placement_cell'
                  ? 'bg-gradient-to-r from-stellar-500 to-nebula-500 text-white shadow-lg stellar-glow'
                  : 'glass text-gray-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              Placement Cell
            </button>
          </div>
        </div>

        {/* Role-Specific Fields */}
        {selectedRole === 'student' && (
          <div className="mb-8 space-y-4 fade-in">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">College Name</label>
              <input
                type="text"
                value={roleSpecificData.collegeName}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, collegeName: e.target.value })}
                placeholder="Enter your college name"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">Batch</label>
              <input
                type="text"
                value={roleSpecificData.batch}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, batch: e.target.value })}
                placeholder="e.g., 2024"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">Department</label>
              <input
                type="text"
                value={roleSpecificData.department}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, department: e.target.value })}
                placeholder="e.g., Computer Science"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">CGPA (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={roleSpecificData.cgpa}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, cgpa: e.target.value })}
                placeholder="e.g., 8.5"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
          </div>
        )}

        {selectedRole === 'recruiter' && (
          <div className="mb-8 space-y-4 fade-in">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">Company Name</label>
              <input
                type="text"
                value={roleSpecificData.companyName}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, companyName: e.target.value })}
                placeholder="Enter your company name"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-nebula-500 focus:border-nebula-500/50 transition-all"
              />
            </div>
          </div>
        )}

        {selectedRole === 'placement_cell' && (
          <div className="mb-8 space-y-4 fade-in">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-2">College Name</label>
              <input
                type="text"
                value={roleSpecificData.placementCollegeName}
                onChange={(e) => setRoleSpecificData({ ...roleSpecificData, placementCollegeName: e.target.value })}
                placeholder="Enter your college name"
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-stellar-500 focus:border-stellar-500/50 transition-all"
              />
            </div>
          </div>
        )}

        {/* Quick Demo Login Section */}
        <div className="mb-6">
          <button
            onClick={() => setShowDemoLogin(!showDemoLogin)}
            className="w-full text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-center gap-2"
          >
            <span>Quick Demo Login</span>
            <svg 
              className={`w-4 h-4 transition-transform ${showDemoLogin ? 'rotate-180' : ''}`} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {showDemoLogin && (
            <div className="mt-4 space-y-3 glass-medium border border-white/15 rounded-2xl p-5 fade-in">
              <p className="text-xs text-gray-300 mb-4 text-center font-medium">✨ Click to sign in with sample credentials</p>
              <button
                onClick={() => handleDemoLogin('student')}
                disabled={loading}
                className="w-full flex items-center justify-between glass-strong border-2 border-cosmos-500/30 text-white px-5 py-4 rounded-xl hover:bg-white/10 transition-all duration-300 disabled:opacity-50 hover:border-cosmos-500/60 hover:scale-[1.02] group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-cosmos-500 to-stellar-500 flex items-center justify-center text-sm font-bold stellar-glow group-hover:scale-110 transition-transform">
                    S
                  </div>
                  <div className="text-left">
                    <div className="font-semibold">Student Demo</div>
                    <div className="text-xs text-gray-300">Arnav Puggal</div>
                  </div>
                </div>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              
              <button
                onClick={() => handleDemoLogin('recruiter')}
                disabled={loading}
                className="w-full flex items-center justify-between glass-strong border-2 border-nebula-500/30 text-white px-5 py-4 rounded-xl hover:bg-white/10 transition-all duration-300 disabled:opacity-50 hover:border-nebula-500/60 hover:scale-[1.02] group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-nebula-500 to-cosmos-500 flex items-center justify-center text-sm font-bold stellar-glow group-hover:scale-110 transition-transform">
                    R
                  </div>
                  <div className="text-left">
                    <div className="font-semibold">Recruiter Demo</div>
                    <div className="text-xs text-gray-300">John Recruiter</div>
                  </div>
                </div>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              
              <button
                onClick={() => handleDemoLogin('placement_cell')}
                disabled={loading}
                className="w-full flex items-center justify-between glass-strong border-2 border-stellar-500/30 text-white px-5 py-4 rounded-xl hover:bg-white/10 transition-all duration-300 disabled:opacity-50 hover:border-stellar-500/60 hover:scale-[1.02] group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-stellar-500 to-nebula-500 flex items-center justify-center text-sm font-bold stellar-glow group-hover:scale-110 transition-transform">
                    P
                  </div>
                  <div className="text-left">
                    <div className="font-semibold">Placement Cell Demo</div>
                    <div className="text-xs text-gray-300">Placement Coordinator</div>
                  </div>
                </div>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="relative mb-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/10"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-4 glass-medium text-gray-300 rounded-full">Or continue with</span>
          </div>
        </div>

        {/* Sign In Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 glass-strong border-2 border-white/20 text-white px-5 py-4 rounded-2xl hover:bg-white/10 transition-all duration-300 disabled:opacity-50 hover:border-cosmos-500/50 hover:scale-[1.02] group"
          >
            <svg className="w-6 h-6 group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span className="font-semibold">Continue with Google</span>
          </button>

          <button
            onClick={handleGithubSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 glass-strong border-2 border-white/20 text-white px-5 py-4 rounded-2xl hover:bg-white/10 transition-all duration-300 disabled:opacity-50 hover:border-nebula-500/50 hover:scale-[1.02] group"
          >
            <svg className="w-6 h-6 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 24 24">
              <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd"/>
            </svg>
            <span className="font-semibold">Continue with GitHub</span>
          </button>
        </div>

        <p className="mt-8 text-center text-xs text-gray-400">
          By signing in, you agree to our <Link href="/terms" className="text-cosmos-400 hover:text-cosmos-300 underline">terms of service</Link>
        </p>

        <div className="mt-6 text-center">
          <Link href="/" className="text-sm text-cosmos-400 hover:text-cosmos-300 transition-colors flex items-center justify-center gap-2 group">
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}
