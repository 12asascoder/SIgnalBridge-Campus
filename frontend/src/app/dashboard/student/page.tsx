'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, Github, Linkedin } from 'lucide-react'

export default function StudentDashboard() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  // Mock demo data for demo users
  const getMockDemoData = () => {
    if (user?.id === 'demo_student_1') {
      return {
        readinessData: [
          {
            role: { id: 'role_sw_engineer', name: 'Software Engineer' },
            readiness: {
              readinessScore: 0.85,
              volatilityScore: 0.3,
              missingSkills: ['System Design'],
            },
            trajectory: {
              dataPoints: [
                { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.7, volatilityScore: 0.4 },
                { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.75, volatilityScore: 0.35 },
                { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.8, volatilityScore: 0.32 },
                { timestamp: new Date().toISOString(), readinessScore: 0.85, volatilityScore: 0.3 },
              ],
            },
          },
          {
            role: { id: 'role_data_scientist', name: 'Data Scientist' },
            readiness: {
              readinessScore: 0.72,
              volatilityScore: 0.35,
              missingSkills: ['Deep Learning'],
            },
            trajectory: {
              dataPoints: [
                { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.65, volatilityScore: 0.4 },
                { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.68, volatilityScore: 0.38 },
                { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.7, volatilityScore: 0.36 },
                { timestamp: new Date().toISOString(), readinessScore: 0.72, volatilityScore: 0.35 },
              ],
            },
          },
        ],
        skillMap: [
          { skillName: 'JavaScript', evidences: [{}, {}, {}, {}] },
          { skillName: 'React', evidences: [{}, {}, {}] },
          { skillName: 'Node.js', evidences: [{}, {}, {}] },
          { skillName: 'TypeScript', evidences: [{}, {}] },
          { skillName: 'SQL', evidences: [{}, {}] },
          { skillName: 'Git', evidences: [{}, {}, {}, {}] },
          { skillName: 'Python', evidences: [{}, {}] },
          { skillName: 'Data Structures', evidences: [{}, {}, {}] },
          { skillName: 'Algorithms', evidences: [{}, {}] },
        ],
        failureRecovery: [
          { skillName: 'System Design', totalFailures: 3, recoveries: 2 },
          { skillName: 'React Hooks', totalFailures: 2, recoveries: 2 },
        ],
        applications: [
          {
            id: 'app_1',
            status: 'interview_scheduled',
            jobTitle: 'Software Engineer - Full Stack',
            companyName: 'TechCorp',
            joiningProbability: 0.75,
          },
        ],
        interviews: [
          {
            id: 'interview_1',
            roomId: 'room_demo_1',
            scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
            interviewType: 'video',
            status: 'scheduled',
            jobTitle: 'Software Engineer - Full Stack',
          },
        ],
        portfolios: [
          {
            id: 'portfolio_1',
            platform: 'github',
            username: 'arnavpuggal',
            profileUrl: 'https://github.com/arnavpuggal',
            verified: true,
            syncedData: {
              repositories: [
                { name: 'ecommerce-app', stars: 15, language: 'TypeScript' },
                { name: 'ml-project', stars: 8, language: 'Python' },
                { name: 'react-dashboard', stars: 12, language: 'JavaScript' },
              ],
              contributions: {
                totalCommits: 120,
                totalRepos: 8,
                languages: ['TypeScript', 'Python', 'JavaScript'],
              },
            },
            lastSynced: new Date().toISOString(),
          },
          {
            id: 'portfolio_2',
            platform: 'linkedin',
            username: 'arnav-puggal',
            profileUrl: 'https://linkedin.com/in/arnav-puggal',
            verified: true,
            syncedData: {},
            lastSynced: new Date().toISOString(),
          },
          {
            id: 'portfolio_3',
            platform: 'portfolio_website',
            username: null,
            profileUrl: 'https://arnavpuggal.dev',
            verified: true,
            syncedData: {},
            lastSynced: new Date().toISOString(),
          },
        ],
        quests: [
          {
            id: 'quest_1',
            workflowId: 'workflow_1',
            questType: 'module',
            title: 'Company Culture & Values',
            description: 'Learn about our company culture and core values',
            contentUrl: 'https://example.com/culture-module',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            completed: false,
            points: 50,
          },
          {
            id: 'quest_2',
            workflowId: 'workflow_1',
            questType: 'webinar',
            title: 'Team Introduction Webinar',
            description: 'Meet your future team members',
            contentUrl: 'https://example.com/webinar',
            dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
            completed: false,
            points: 30,
          },
        ],
      }
    }
    return null
  }

  const fetchDashboardData = useCallback(async () => {
    // Check if this is a demo user - use mock data immediately
    const mockData = getMockDemoData()
    
    // For demo users, always use mock data first
    if (mockData && user?.id === 'demo_student_1') {
      setLoading(true)
      // Simulate a small delay for realism
      setTimeout(() => {
        setDashboardData(mockData)
        setLoading(false)
      }, 500)
      return
    }
    
    setLoading(true)
    
    try {
      const response = await api.get('/api/students/dashboard')
      const data = response.data
      
      // Check if backend returned empty data - if so, use mock data for demo users
      const hasData = (data.readinessData && data.readinessData.length > 0) ||
                     (data.skillMap && data.skillMap.length > 0) ||
                     (data.applications && data.applications.length > 0)
      
      if (!hasData && mockData && user?.id === 'demo_student_1') {
        // Backend returned empty data, use mock data for demo user
        console.log('Backend returned empty data, using mock data for demo user')
        setDashboardData(mockData)
      } else {
        // Ensure all sections exist even if empty
        const processedData = {
          readinessData: data.readinessData || [],
          skillMap: data.skillMap || [],
          failureRecovery: data.failureRecovery || [],
          misconceptions: data.misconceptions || [],
          applications: data.applications || [],
          interviews: data.interviews || [],
          portfolios: data.portfolios || [],
          quests: data.quests || [],
        }
        
        setDashboardData(processedData)
      }
    } catch (error: any) {
      // Handle network errors gracefully
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED') || error.code === 'ECONNABORTED') {
        // If demo user, show mock data; otherwise show empty structure
        if (mockData) {
          console.log('Backend not available, showing demo data for demo user')
          setDashboardData(mockData)
        } else {
          console.warn('Backend server not running. Showing empty dashboard structure.')
          setDashboardData({
            readinessData: [],
            skillMap: [],
            failureRecovery: [],
            misconceptions: [],
            applications: [],
            interviews: [],
            portfolios: [],
            quests: [],
          })
        }
      } else {
        console.error('Failed to fetch dashboard data:', error)
        // Even on other errors, show mock data for demo users
        if (mockData) {
          setDashboardData(mockData)
        } else {
          // For new users, show empty structure so all sections are visible
          setDashboardData({
            readinessData: [],
            skillMap: [],
            failureRecovery: [],
            misconceptions: [],
            applications: [],
            interviews: [],
            portfolios: [],
            quests: [],
          })
        }
      }
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    } else if (user && user.role !== 'student') {
      router.push('/')
    } else if (user && user.role === 'student' && (user as any).needsSetup) {
      router.push('/setup')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user && user.role === 'student') {
      fetchDashboardData()
    }
  }, [user, fetchDashboardData])

  // Check for setup completion query param and refresh data
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    if (urlParams.get('setup') === 'complete') {
      // Remove query param
      window.history.replaceState({}, '', '/dashboard/student')
      // Refresh dashboard data after setup
      setTimeout(() => {
        fetchDashboardData()
      }, 2000) // Give backend time to process resume and portfolio
    }
  }, [fetchDashboardData])

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center scale-in">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-cosmos-500/30 border-t-cosmos-500 mx-auto mb-6 stellar-glow"></div>
          <p className="text-gray-300 text-lg mb-2">Loading your dashboard...</p>
          <p className="text-gray-400 text-sm">Fetching all your data and features</p>
        </div>
      </div>
    )
  }

  // Always show dashboard structure, even if data is empty
  // This ensures all features are visible for new users
  const displayData = dashboardData || {
    readinessData: [],
    skillMap: [],
    failureRecovery: [],
    misconceptions: [],
    applications: [],
    interviews: [],
    portfolios: [],
    quests: [],
  }

  return (
    <div className="min-h-screen relative">
      <nav className="glass-strong fixed top-0 left-0 right-0 z-50 border-b border-white/10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <span className="text-3xl font-bold nebula-text">SignalBridge</span>
            </Link>
            <div className="flex items-center gap-6">
              <Link
                href="/matching"
                className="glass-medium border border-white/20 text-gray-300 hover:text-white px-4 py-2 rounded-xl hover:bg-white/10 transition-all"
              >
                Resume & Matching
              </Link>
              <div className="glass-medium px-4 py-2 rounded-xl border border-white/10">
                <span className="text-gray-200 font-medium">{user?.name}</span>
              </div>
              <button
                onClick={() => router.push('/login')}
                className="glass-medium border border-white/20 text-gray-300 hover:text-white px-4 py-2 rounded-xl hover:bg-white/10 transition-all"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pt-32 relative z-10">
        <div className="mb-10 fade-in">
          <h2 className="text-5xl font-bold text-white mb-3">Student Dashboard</h2>
          <p className="text-gray-300 text-lg">Track your employability signals and readiness scores</p>
        </div>

        {/* Welcome Message for New Users */}
        {dashboardData && 
         (!dashboardData.readinessData || dashboardData.readinessData.length === 0) &&
         (!dashboardData.skillMap || dashboardData.skillMap.length === 0) &&
         (!dashboardData.applications || dashboardData.applications.length === 0) && (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in stellar-glow border-2 border-cosmos-500/30">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center flex-shrink-0">
                <CheckCircle className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-white mb-2">Welcome to SignalBridge! 🎉</h3>
                <p className="text-gray-300 mb-3">
                  Your profile setup is complete! We're analyzing your resume and portfolio to build your employability signals.
                </p>
                <p className="text-gray-400 text-sm">
                  Your readiness scores, skill evidence, and personalized insights will appear here as our AI processes your data. 
                  This usually takes a few minutes.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Readiness Scores */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
          {displayData.readinessData && displayData.readinessData.length > 0 ? (
            displayData.readinessData.map((item: any, idx: number) => (
            <div key={idx} className="cosmos-card p-8 rounded-3xl group fade-in" style={{ animationDelay: `${idx * 0.1}s` }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">{item.role.name}</h3>
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-6 h-6 text-cosmos-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-6">
                <span className="text-4xl font-bold nebula-text">
                  {(item.readiness.readinessScore * 100).toFixed(1)}%
                </span>
                <span className="text-sm text-gray-300 font-medium">readiness</span>
              </div>
              <div className="mb-4">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-300 font-medium">Volatility</span>
                  <span className={`font-semibold ${item.readiness.volatilityScore > 0.5 ? 'text-red-400' : 'text-green-400'}`}>
                    {(item.readiness.volatilityScore * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full glass-medium rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-all duration-500 ${item.readiness.volatilityScore > 0.5 ? 'bg-gradient-to-r from-red-500 to-red-600' : 'bg-gradient-to-r from-green-500 to-green-600'}`}
                    style={{ width: `${item.readiness.volatilityScore * 100}%` }}
                  />
                </div>
              </div>
              {item.readiness.missingSkills.length > 0 && (
                <div className="mt-5 pt-4 border-t border-white/10">
                  <p className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Missing skills</p>
                  <div className="flex flex-wrap gap-2">
                    {item.readiness.missingSkills.slice(0, 3).map((skill: string) => (
                      <span key={skill} className="text-xs glass-medium border border-yellow-500/30 text-yellow-300 px-3 py-1.5 rounded-lg font-medium">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
          ) : (
            <div className="col-span-full cosmos-card p-8 rounded-3xl text-center fade-in">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center">
                <TrendingUp className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No Readiness Data Yet</h3>
              <p className="text-gray-300 mb-4">Your readiness scores will appear here once you start adding skills and evidence.</p>
              <p className="text-gray-400 text-sm">Skills from your resume and portfolio will be automatically analyzed.</p>
            </div>
          )}
        </div>

        {/* Readiness Trajectory */}
        {displayData.readinessData && displayData.readinessData.length > 0 ? (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-white">Readiness Trajectory</h3>
            </div>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={displayData.readinessData[0]?.trajectory?.dataPoints || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={(value) => new Date(value).toLocaleDateString()}
                  stroke="rgba(255,255,255,0.5)"
                />
                <YAxis domain={[0, 1]} tickFormatter={(value) => `${(value * 100).toFixed(0)}%`} stroke="rgba(255,255,255,0.5)" />
                <Tooltip 
                  formatter={(value: number) => [`${(value * 100).toFixed(1)}%`, 'Readiness']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px' }}
                />
                <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.8)' }} />
                <Line 
                  type="monotone" 
                  dataKey="readinessScore" 
                  stroke="#6366f1" 
                  strokeWidth={3}
                  name="Readiness Score"
                  dot={{ fill: '#6366f1', r: 4 }}
                  activeDot={{ r: 6 }}
                />
                <Line 
                  type="monotone" 
                  dataKey="volatilityScore" 
                  stroke="#ef4444" 
                  strokeWidth={3}
                  name="Volatility"
                  dot={{ fill: '#ef4444', r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Readiness Trajectory</h3>
            </div>
            <div className="text-center py-12">
              <p className="text-gray-300 mb-2">Your readiness trajectory will appear here</p>
              <p className="text-gray-400 text-sm">Track your progress over time as you add skills and evidence</p>
            </div>
          </div>
        )}

        {/* Failure Recovery Graph */}
        {displayData.failureRecovery && displayData.failureRecovery.length > 0 ? (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500/20 to-green-500/20 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Failure-to-Recovery Analysis</h3>
            </div>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={displayData.failureRecovery}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="skillName" stroke="rgba(255,255,255,0.5)" />
                <YAxis stroke="rgba(255,255,255,0.5)" />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px' }}
                />
                <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.8)' }} />
                <Bar dataKey="totalFailures" fill="#ef4444" name="Failures" radius={[8, 8, 0, 0]} />
                <Bar dataKey="recoveries" fill="#10b981" name="Recoveries" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500/20 to-green-500/20 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Failure-to-Recovery Analysis</h3>
            </div>
            <div className="text-center py-12">
              <p className="text-gray-300 mb-2">Failure and recovery patterns will appear here</p>
              <p className="text-gray-400 text-sm">Track how you bounce back from challenges and learn from mistakes</p>
            </div>
          </div>
        )}

        {/* Skill Signals */}
        <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
              <CheckCircle className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-white">Skill Signals</h3>
          </div>
          {displayData.skillMap && displayData.skillMap.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayData.skillMap.slice(0, 9).map((skill: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-5 hover:border-cosmos-500/50 hover:scale-105 transition-all duration-300 group">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-white text-lg">{skill.skillName}</h4>
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <CheckCircle className="w-4 h-4 text-cosmos-400" />
                    </div>
                  </div>
                  <p className="text-sm text-gray-300 font-medium">
                    {skill.evidences?.length || 0} evidence point{skill.evidences?.length !== 1 ? 's' : ''}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-300 text-lg mb-4">No skill evidence yet</p>
              <p className="text-gray-400 text-sm">Add skills to get started!</p>
            </div>
          )}
        </div>

        {/* Applications & Interviews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-blue-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Active Applications</h3>
            </div>
            <div className="space-y-4">
              {displayData.applications && displayData.applications.length > 0 ? (
                displayData.applications.map((app: any, idx: number) => (
                  <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-5 hover:border-cosmos-500/50 hover:scale-[1.02] transition-all duration-300 group">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h4 className="font-bold text-white text-lg mb-1">{app.jobTitle || 'Software Engineer'}</h4>
                        <p className="text-sm text-gray-300">{app.companyName || 'TechCorp'}</p>
                      </div>
                      <span className={`px-4 py-2 rounded-xl text-xs font-bold ${
                        app.status === 'offer_extended' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                        app.status === 'interview_scheduled' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                        app.status === 'shortlisted' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                        'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                      }`}>
                        {app.status?.replace('_', ' ').toUpperCase() || 'APPLIED'}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-300">No active applications</p>
                </div>
              )}
            </div>
          </div>

          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Upcoming Interviews</h3>
            </div>
            <div className="space-y-4">
              {displayData.interviews && displayData.interviews.length > 0 ? (
                displayData.interviews.map((interview: any, idx: number) => (
                  <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-5 hover:border-cosmos-500/50 hover:scale-[1.02] transition-all duration-300 group">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h4 className="font-bold text-white text-lg mb-1">{interview.jobTitle || 'Software Engineer'}</h4>
                        <p className="text-sm text-gray-300">
                          {interview.scheduledAt ? new Date(interview.scheduledAt).toLocaleString() : 'TBD'}
                        </p>
                      </div>
                      <Link
                        href={`/interviews/${interview.roomId || interview.id}`}
                        className="px-4 py-2 cosmos-button text-white rounded-xl text-sm font-semibold transition-all hover:scale-105"
                      >
                        Join Interview
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-300">No upcoming interviews</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Portfolio Integrations */}
        <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center">
              <Github className="w-5 h-5 text-green-400" />
            </div>
            <h3 className="text-2xl font-bold text-white">Portfolio Integrations</h3>
          </div>
          {displayData.portfolios && displayData.portfolios.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {displayData.portfolios.map((portfolio: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-105 transition-all duration-300 group">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      {portfolio.platform === 'github' && (
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Github className="w-5 h-5 text-white" />
                        </div>
                      )}
                      {portfolio.platform === 'linkedin' && (
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Linkedin className="w-5 h-5 text-white" />
                        </div>
                      )}
                      <div>
                        <h4 className="font-bold text-white capitalize text-lg">{portfolio.platform}</h4>
                        <p className="text-sm text-gray-300">@{portfolio.username}</p>
                      </div>
                    </div>
                    {portfolio.verified && (
                      <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                        <CheckCircle className="w-5 h-5 text-green-400" />
                      </div>
                    )}
                  </div>
                  {portfolio.syncedData?.repositories && (
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <p className="text-xs text-gray-300 font-medium">
                        {portfolio.syncedData.repositories.length} repositories
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center">
                <Github className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-300 text-lg mb-2">No portfolio integrations yet</p>
              <Link
                href="/setup"
                className="inline-block mt-4 px-6 py-3 cosmos-button text-white rounded-xl font-semibold transition-all hover:scale-105"
              >
                Connect Portfolio
              </Link>
            </div>
          )}
        </div>

        {/* Onboarding Quests */}
        <div className="cosmos-card p-8 rounded-3xl fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-yellow-400" />
            </div>
            <h3 className="text-2xl font-bold text-white">Onboarding Quests</h3>
          </div>
          {displayData.quests && displayData.quests.length > 0 ? (
            <div className="space-y-4">
              {displayData.quests.map((quest: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300 group">
                  <div className="flex justify-between items-center">
                    <div className="flex-1">
                      <h4 className="font-bold text-white text-lg mb-2">{quest.title}</h4>
                      <p className="text-sm text-gray-300">{quest.description}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="glass-light px-3 py-1.5 rounded-lg">
                        <span className="text-sm text-gray-300 font-semibold">{quest.points} pts</span>
                      </div>
                      {quest.completed ? (
                        <div className="w-10 h-10 rounded-xl bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                          <CheckCircle className="w-6 h-6 text-green-400" />
                        </div>
                      ) : (
                        <Link
                          href={`/quests/${quest.id}`}
                          className="px-5 py-2.5 cosmos-button text-white rounded-xl text-sm font-semibold transition-all hover:scale-105"
                        >
                          Start Quest
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-300 text-lg mb-2">No onboarding quests yet</p>
              <p className="text-gray-400 text-sm">Complete quests to earn points and prepare for your career journey</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

