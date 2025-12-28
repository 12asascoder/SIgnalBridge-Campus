'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import Link from 'next/link'

export default function Home() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user) {
      // Check if student needs setup
      // BUT: Demo student (demo_student_1) bypasses setup (has seeded data)
      if (user.role === 'student' && (user as any).needsSetup && user.id !== 'demo_student_1') {
        router.push('/setup')
        return
      }
      
      // Redirect to appropriate dashboard if already logged in
      if (user.role === 'student') {
        router.push('/dashboard/student')
      } else if (user.role === 'recruiter') {
        router.push('/dashboard/recruiter')
      } else if (user.role === 'placement_cell') {
        router.push('/dashboard/placement')
      }
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center scale-in">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-cosmos-500/30 border-t-cosmos-500 mx-auto mb-6 stellar-glow"></div>
          <p className="text-gray-300 text-lg">Loading...</p>
        </div>
      </div>
    )
  }

  if (user) {
    // Show loading while redirecting
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center scale-in">
          <div className="w-16 h-16 mx-auto mb-4">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-cosmos-500/30 border-t-cosmos-500 stellar-glow"></div>
          </div>
          <p className="text-gray-300 text-lg">Redirecting...</p>
        </div>
      </div>
    )
  }

  // Landing page for non-authenticated users
  return (
    <div className="min-h-screen relative">
      {/* Navigation */}
      <nav className="glass-strong fixed top-0 left-0 right-0 z-50 border-b border-white/10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center gap-3 fade-in">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <h1 className="text-3xl font-bold nebula-text">
                SignalBridge
              </h1>
            </div>
            <div className="flex items-center gap-4 fade-in">
              <Link
                href="/login"
                className="cosmos-button text-white px-8 py-3 rounded-xl font-semibold text-sm tracking-wide"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 pt-40 relative z-10">
        <div className="text-center mb-20 fade-in">
          <div className="inline-block mb-6">
            <span className="glass-medium px-4 py-2 rounded-full text-sm text-cosmos-300 border border-cosmos-500/30">
              ✨ Next-Gen Recruitment Platform
            </span>
          </div>
          <h2 className="text-7xl font-bold text-white mb-6 leading-tight">
            Campus Employability
            <span className="block nebula-text mt-3 float-animation">
              Signal Infrastructure
            </span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto mt-8 leading-relaxed">
            Replace static resumes with <span className="text-white font-semibold">continuous, verifiable employability signals</span>.
            Track skills, measure readiness, and make data-driven hiring decisions.
          </p>
          <div className="flex justify-center gap-4 mt-10">
            <Link
              href="/login"
              className="cosmos-button text-white px-10 py-4 rounded-xl text-lg font-semibold scale-in"
            >
              Get Started
            </Link>
            <button className="glass-strong text-white px-10 py-4 rounded-xl text-lg font-semibold border border-white/20 hover:bg-white/10 transition-all scale-in">
              Learn More
            </button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
          <div className="cosmos-card p-10 rounded-3xl slide-in-left group">
            <div className="w-16 h-16 bg-gradient-to-br from-cosmos-500 to-nebula-500 rounded-2xl flex items-center justify-center mb-6 stellar-glow group-hover:scale-110 transition-transform duration-300">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-white mb-3">Dynamic Signals</h3>
            <p className="text-gray-300 leading-relaxed">
              Real-time skill tracking with decay modeling and volatility measurement. Skills evolve, so should your assessment.
            </p>
          </div>

          <div className="cosmos-card p-10 rounded-3xl fade-in group">
            <div className="w-16 h-16 bg-gradient-to-br from-nebula-500 to-stellar-500 rounded-2xl flex items-center justify-center mb-6 stellar-glow group-hover:scale-110 transition-transform duration-300">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-white mb-3">Skill Provenance</h3>
            <p className="text-gray-300 leading-relaxed">
              Track where skills come from - courses, projects, self-learning, or work experience. Understand skill origins.
            </p>
          </div>

          <div className="cosmos-card p-10 rounded-3xl slide-in-right group">
            <div className="w-16 h-16 bg-gradient-to-br from-stellar-500 to-cosmos-500 rounded-2xl flex items-center justify-center mb-6 stellar-glow group-hover:scale-110 transition-transform duration-300">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-white mb-3">Bias Detection</h3>
            <p className="text-gray-300 leading-relaxed">
              Counterfactual hiring simulations reveal bias in traditional filters. Make fair, evidence-based decisions.
            </p>
          </div>
        </div>

        {/* Role Cards */}
        <div className="mb-20">
          <h3 className="text-5xl font-bold text-center text-white mb-16 nebula-text fade-in">For Everyone</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Student Card */}
            <div className="cosmos-card p-8 rounded-3xl border-2 border-cosmos-500/30 group hover:border-cosmos-500/60 transition-all duration-300">
              <div className="flex items-center mb-6">
                <div className="w-14 h-14 bg-gradient-to-br from-cosmos-500 to-stellar-500 rounded-2xl flex items-center justify-center mr-4 stellar-glow group-hover:scale-110 transition-transform duration-300">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <h4 className="text-2xl font-bold text-white">Students</h4>
              </div>
              <p className="text-gray-300 mb-6 leading-relaxed">
                Track your skill development, see readiness scores, and understand your employability trajectory.
              </p>
              <ul className="text-sm text-gray-400 space-y-3">
                <li className="flex items-center gap-3">
                  <span className="text-cosmos-400 text-lg">✦</span>
                  <span>Skill trajectory visualization</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-cosmos-400 text-lg">✦</span>
                  <span>Readiness scores by role</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-cosmos-400 text-lg">✦</span>
                  <span>Failure-to-recovery analysis</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-cosmos-400 text-lg">✦</span>
                  <span>Skill provenance mapping</span>
                </li>
              </ul>
            </div>

            {/* Recruiter Card */}
            <div className="cosmos-card p-8 rounded-3xl border-2 border-nebula-500/30 group hover:border-nebula-500/60 transition-all duration-300">
              <div className="flex items-center mb-6">
                <div className="w-14 h-14 bg-gradient-to-br from-nebula-500 to-cosmos-500 rounded-2xl flex items-center justify-center mr-4 stellar-glow group-hover:scale-110 transition-transform duration-300">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <h4 className="text-2xl font-bold text-white">Recruiters</h4>
              </div>
              <p className="text-gray-300 mb-6 leading-relaxed">
                Find candidates by capability, not credentials. Compare readiness and detect hiring bias.
              </p>
              <ul className="text-sm text-gray-400 space-y-3">
                <li className="flex items-center gap-3">
                  <span className="text-nebula-400 text-lg">✦</span>
                  <span>Capability-based search</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-nebula-400 text-lg">✦</span>
                  <span>Candidate comparison</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-nebula-400 text-lg">✦</span>
                  <span>Bias detection tools</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-nebula-400 text-lg">✦</span>
                  <span>Counterfactual simulations</span>
                </li>
              </ul>
            </div>

            {/* Placement Cell Card */}
            <div className="cosmos-card p-8 rounded-3xl border-2 border-stellar-500/30 group hover:border-stellar-500/60 transition-all duration-300">
              <div className="flex items-center mb-6">
                <div className="w-14 h-14 bg-gradient-to-br from-stellar-500 to-nebula-500 rounded-2xl flex items-center justify-center mr-4 stellar-glow group-hover:scale-110 transition-transform duration-300">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h4 className="text-2xl font-bold text-white">Placement Cells</h4>
              </div>
              <p className="text-gray-300 mb-6 leading-relaxed">
                Monitor cohort readiness, get early warnings, and analyze training ROI.
              </p>
              <ul className="text-sm text-gray-400 space-y-3">
                <li className="flex items-center gap-3">
                  <span className="text-stellar-400 text-lg">✦</span>
                  <span>Cohort readiness heatmaps</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-stellar-400 text-lg">✦</span>
                  <span>Early warning alerts</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-stellar-400 text-lg">✦</span>
                  <span>Training ROI analysis</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="text-stellar-400 text-lg">✦</span>
                  <span>Supply/demand forecasting</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center cosmos-card rounded-3xl p-16 stellar-glow scale-in">
          <div className="inline-block mb-6">
            <span className="glass-medium px-4 py-2 rounded-full text-sm text-cosmos-300 border border-cosmos-500/30">
              🚀 Start Your Journey Today
            </span>
          </div>
          <h3 className="text-5xl font-bold text-white mb-6">Ready to Get Started?</h3>
          <p className="text-xl text-gray-300 mb-10 max-w-2xl mx-auto leading-relaxed">
            Join SignalBridge and transform how you measure and demonstrate employability.
          </p>
          <Link
            href="/login"
            className="inline-block cosmos-button text-white px-12 py-5 rounded-2xl text-xl font-bold tracking-wide"
          >
            Get Started Now
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="glass-strong border-t border-white/10 mt-20 relative z-10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center">
                <span className="text-white font-bold">S</span>
              </div>
              <h4 className="text-xl font-bold nebula-text">SignalBridge</h4>
            </div>
            <p className="text-gray-400 mb-2">&copy; 2024 SignalBridge. Campus Employability Signal Infrastructure.</p>
            <p className="text-gray-500 text-sm">Built with ❤️ for better recruitment</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
