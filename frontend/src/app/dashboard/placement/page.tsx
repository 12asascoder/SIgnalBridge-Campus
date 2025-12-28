'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { AlertTriangle, TrendingUp, TrendingDown, Bell, Settings, Users, Briefcase, Shield, Play, Pause, RotateCcw, Target, BarChart3, Video, Phone } from 'lucide-react'

export default function PlacementDashboard() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'overview' | 'jobs' | 'policies' | 'agents' | 'simulator'>('overview')
  const [cohorts, setCohorts] = useState<any[]>([])
  const [warnings, setWarnings] = useState<any[]>([])
  const [rois, setRois] = useState<any[]>([])
  const [pendingJobs, setPendingJobs] = useState<any[]>([])
  const [policies, setPolicies] = useState<any[]>([])
  const [agents, setAgents] = useState<any[]>([])
  const [agentGovernance, setAgentGovernance] = useState<Record<string, any>>({})
  const [matchingStats, setMatchingStats] = useState<any>(null)
  const [interviews, setInterviews] = useState<any[]>([])
  const [loadingInterviews, setLoadingInterviews] = useState(false)
  const [loading, setLoading] = useState(true)
  const [batch, setBatch] = useState('2024')

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    } else if (user && user.role !== 'placement_cell') {
      router.push('/')
    }
  }, [user, authLoading, router])

  // Mock demo data for demo placement cell
  const getMockDemoData = () => {
    if (user?.id === 'demo_placement_1') {
      return {
        cohorts: [
          { 
            roleName: 'Software Engineer', 
            averageReadiness: 0.75, 
            totalStudents: 45, 
            readyCount: 38,
            supplyGap: -7, // 7 students short
            riskLevel: 'medium'
          },
          { 
            roleName: 'Data Scientist', 
            averageReadiness: 0.68, 
            totalStudents: 30, 
            readyCount: 25,
            supplyGap: -5, // 5 students short
            riskLevel: 'low'
          },
          { 
            roleName: 'Product Manager', 
            averageReadiness: 0.72, 
            totalStudents: 20, 
            readyCount: 18,
            supplyGap: 3, // 3 students surplus
            riskLevel: 'low'
          },
        ],
        warnings: [
          { 
            type: 'oversupply', 
            roleName: 'Frontend Developer', 
            severity: 'high', 
            message: '45 students ready, only 20 positions available',
            predictedDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          },
          { 
            type: 'undersupply', 
            roleName: 'DevOps Engineer', 
            severity: 'medium', 
            message: 'Only 8 students ready, 25 positions needed',
            predictedDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString()
          },
        ],
        rois: [
          { 
            courseName: 'System Design Bootcamp', 
            cost: 50000, 
            placements: 15, 
            avgSalary: 1200000, 
            roi: 2.4,
            courseId: 'course_1'
          },
          { 
            courseName: 'Data Science Fundamentals', 
            cost: 30000, 
            placements: 12, 
            avgSalary: 1000000, 
            roi: 2.0,
            courseId: 'course_2'
          },
        ],
        pendingJobs: [
          { 
            id: 'job_1', 
            company: 'TechCorp', 
            title: 'Software Engineer - Full Stack',
            description: 'Full stack developer position with React and Node.js',
            role: 'Software Engineer', 
            status: 'pending_approval', 
            createdAt: new Date().toISOString() 
          },
          { 
            id: 'job_2', 
            company: 'DataInc', 
            title: 'Data Scientist - ML Engineer',
            description: 'Machine learning engineer position',
            role: 'Data Scientist', 
            status: 'pending_approval', 
            createdAt: new Date().toISOString() 
          },
        ],
        policies: [
          { 
            id: 'policy_1', 
            name: 'Minimum CGPA Requirement', 
            policyType: 'cgpa_threshold',
            policyConfig: { minCgpa: 7.5 },
            isActive: true
          },
          { 
            id: 'policy_2', 
            name: 'Maximum Applications per Student', 
            policyType: 'application_limit',
            policyConfig: { maxApplications: 10 },
            isActive: true
          },
        ],
        agents: [
          { id: 'agent_1', name: 'SkillDecayAgent', status: 'active', lastRun: new Date().toISOString() },
          { id: 'agent_2', name: 'FailureAnalysisAgent', status: 'active', lastRun: new Date().toISOString() },
        ],
        interviews: [
          {
            id: 'interview_demo_1',
            roomId: 'room_demo_1',
            studentId: 'demo_student_1',
            recruiterId: 'demo_recruiter_1',
            status: 'in_progress',
            interviewType: 'video',
            roundNumber: 1,
            participants: [
              { userId: 'demo_student_1', role: 'student', name: 'Arnav Puggal', isActive: true },
              { userId: 'demo_recruiter_1', role: 'recruiter', name: 'John Recruiter', isActive: true },
            ],
            createdAt: new Date().toISOString(),
          },
        ],
      }
    }
    return null
  }

  useEffect(() => {
    if (user && user.role === 'placement_cell') {
      const mockData = getMockDemoData()
      if (mockData) {
        // Set mock data immediately for demo user
        setCohorts(mockData.cohorts)
        setWarnings(mockData.warnings)
        setRois(mockData.rois)
        setPendingJobs(mockData.pendingJobs)
        setPolicies(mockData.policies)
        setAgents(mockData.agents)
        setMatchingStats(mockData.matchingStats)
        setInterviews(mockData.interviews || [])
        setLoading(false)
      } else {
        fetchAllData()
      }
    }
  }, [user, batch, activeTab])

  const fetchAllData = async () => {
    setLoading(true)
    try {
      await Promise.all([
        fetchCohortReadiness(),
        fetchEarlyWarnings(),
        fetchTrainingROI(),
        fetchMatchingStats(),
        fetchInterviews(),
        activeTab === 'jobs' && fetchPendingJobs(),
        activeTab === 'policies' && fetchPolicies(),
        activeTab === 'agents' && fetchAgents(),
      ])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setCohorts(mockData.cohorts)
          setWarnings(mockData.warnings)
          setRois(mockData.rois)
          setPendingJobs(mockData.pendingJobs)
          setPolicies(mockData.policies)
          setAgents(mockData.agents)
          setMatchingStats(mockData.matchingStats)
          setInterviews(mockData.interviews || [])
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const fetchMatchingStats = async () => {
    try {
      // TODO: Create backend endpoint for matching statistics
      // For now, use mock data
      const mockData = getMockDemoData()
      if (mockData && mockData.matchingStats) {
        setMatchingStats(mockData.matchingStats)
      }
    } catch (error: any) {
      console.error('Failed to fetch matching stats:', error)
      const mockData = getMockDemoData()
      if (mockData && mockData.matchingStats) {
        setMatchingStats(mockData.matchingStats)
      }
    }
  }

  const fetchCohortReadiness = async () => {
    try {
      const response = await api.get('/api/placement/cohort-readiness', { params: { batch } })
      setCohorts(response.data.cohorts || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setCohorts(mockData.cohorts)
        }
      } else {
        console.error('Failed to fetch cohort readiness:', error)
      }
    }
  }

  const fetchEarlyWarnings = async () => {
    try {
      const response = await api.get('/api/placement/early-warnings')
      setWarnings(response.data.alerts || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setWarnings(mockData.warnings)
        }
      } else {
        console.error('Failed to fetch warnings:', error)
      }
    }
  }

  const fetchTrainingROI = async () => {
    try {
      const response = await api.get('/api/placement/courses-roi')
      setRois(response.data.rois || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setRois(mockData.rois)
        }
      } else {
        console.error('Failed to fetch ROI:', error)
      }
    }
  }

  const fetchPendingJobs = async () => {
    try {
      const response = await api.get('/api/governance/jobs/pending')
      setPendingJobs(response.data.jobs || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setPendingJobs(mockData.pendingJobs)
        }
      } else {
        console.error('Failed to fetch pending jobs:', error)
      }
    }
  }

  const fetchPolicies = async () => {
    try {
      // Get university ID from user
      const response = await api.get('/api/governance/policies/:universityId') // TODO: Fix endpoint
      setPolicies(response.data.policies || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setPolicies(mockData.policies)
        }
      } else {
        console.error('Failed to fetch policies:', error)
      }
    }
  }

  const fetchAgents = async () => {
    try {
      const response = await api.get('/api/agents')
      setAgents(response.data.agents || [])
      
      // Fetch governance for each agent
      const governancePromises = response.data.agents.map((agent: any) =>
        api.get(`/api/agents/${agent.id}/governance`).then(r => [agent.id, r.data.governance])
      )
      const governanceResults = await Promise.all(governancePromises)
      setAgentGovernance(Object.fromEntries(governanceResults))
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setAgents(mockData.agents)
          setAgentGovernance({
            'agent_1': { enabled: true, overrideCount: 0, lastOverride: null },
            'agent_2': { enabled: true, overrideCount: 0, lastOverride: null },
          })
        }
      } else {
        console.error('Failed to fetch agents:', error)
      }
    }
  }

  const handleJobReview = async (jobId: string, decision: 'approved' | 'rejected') => {
    try {
      await api.post(`/api/governance/jobs/${jobId}/review`, { decision })
      await fetchPendingJobs()
    } catch (error) {
      console.error('Failed to review job:', error)
    }
  }

  const handleAgentPause = async (agentId: string) => {
    try {
      await api.post(`/api/agents/${agentId}/pause`, { reason: 'Manual pause by placement cell' })
      await fetchAgents()
    } catch (error) {
      console.error('Failed to pause agent:', error)
    }
  }

  const handleAgentResume = async (agentId: string) => {
    try {
      await api.post(`/api/agents/${agentId}/resume`)
      await fetchAgents()
    } catch (error) {
      console.error('Failed to resume agent:', error)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cosmos-500 mx-auto stellar-glow"></div>
          <p className="mt-4 text-gray-300">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  const getRiskColor = (riskLevel: string | undefined) => {
    if (!riskLevel) return 'glass border border-green-500/30 text-green-300'
    switch (riskLevel.toLowerCase()) {
      case 'high': return 'glass border border-red-500/30 text-red-300'
      case 'medium': return 'glass border border-yellow-500/30 text-yellow-300'
      default: return 'glass border border-green-500/30 text-green-300'
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-600'
      case 'high': return 'bg-orange-600'
      case 'medium': return 'bg-yellow-600'
      default: return 'bg-cosmos-600'
    }
  }

  return (
    <div className="min-h-screen relative">
      <nav className="glass-strong fixed top-0 left-0 right-0 z-50 border-b border-white/10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-stellar-500 to-nebula-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <span className="text-3xl font-bold nebula-text">SignalBridge</span>
            </Link>
            <div className="flex items-center gap-6">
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
        <div className="flex justify-between items-center mb-10 fade-in">
          <div>
            <h2 className="text-5xl font-bold text-white mb-3">Placement Cell Control Center</h2>
            <p className="text-gray-300 text-lg">Monitor cohort readiness and optimize training ROI</p>
          </div>
          <select
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            className="glass border border-white/20 rounded-xl px-4 py-2 text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-cosmos-500"
          >
            <option value="2024" className="bg-gray-900">Batch 2024</option>
            <option value="2025" className="bg-gray-900">Batch 2025</option>
            <option value="2026" className="bg-gray-900">Batch 2026</option>
          </select>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-8 border-b border-white/10">
          {[
            { id: 'overview', label: 'Overview', icon: TrendingUp },
            { id: 'jobs', label: 'Job Approvals', icon: Briefcase },
            { id: 'policies', label: 'Policies', icon: Settings },
            { id: 'agents', label: 'AI Agents', icon: Shield },
            { id: 'simulator', label: 'Policy Simulator', icon: RotateCcw },
          ].map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-cosmos-500 text-cosmos-400'
                    : 'border-transparent text-gray-400 hover:text-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <>
            {/* Early Warnings */}
            {warnings.length > 0 && (
              <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
                <div className="flex items-center gap-2 mb-4">
                  <Bell className="w-5 h-5 text-orange-400" />
                  <h3 className="text-xl font-semibold text-white">Early Warning Alerts</h3>
                </div>
                <div className="space-y-3">
                  {warnings.slice(0, 5).map((warning, idx) => (
                    <div
                      key={idx}
                      className={`border-l-4 ${getSeverityColor(warning.severity || 'medium')} p-4 glass rounded-xl`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-white">{warning.roleName || warning.role || 'Unknown Role'}</div>
                          <div className="text-sm text-gray-300 mt-1">{warning.message || 'No message available'}</div>
                        </div>
                        <span className={`px-2 py-1 rounded-lg text-xs font-semibold ${getRiskColor(warning.severity || 'medium')}`}>
                          {(warning.severity || 'medium').toUpperCase()}
                        </span>
                      </div>
                      {warning.predictedDate && (
                        <div className="text-xs text-gray-400 mt-2">
                          Predicted: {new Date(warning.predictedDate).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cohort Readiness Heatmap */}
            <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
              <h3 className="text-xl font-semibold text-white mb-4">Cohort Readiness Heatmap</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left p-3 font-semibold text-gray-300">Role</th>
                      <th className="text-center p-3 font-semibold text-gray-300">Total Students</th>
                      <th className="text-center p-3 font-semibold text-gray-300">Ready</th>
                      <th className="text-center p-3 font-semibold text-gray-300">Avg Readiness</th>
                      <th className="text-center p-3 font-semibold text-gray-300">Supply Gap</th>
                      <th className="text-center p-3 font-semibold text-gray-300">Risk Level</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cohorts.map((cohort, idx) => (
                      <tr key={idx} className="border-b border-white/10 hover:bg-white/5">
                        <td className="p-3 font-medium text-white">{cohort.roleName || cohort.role || 'Unknown'}</td>
                        <td className="p-3 text-center text-gray-300">{cohort.totalStudents || cohort.studentCount || 0}</td>
                        <td className="p-3 text-center text-gray-300">{cohort.readyCount || 0}</td>
                        <td className="p-3 text-center">
                          <span className="font-semibold nebula-text">
                            {((cohort.averageReadiness || cohort.readiness || 0) * 100).toFixed(1)}%
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span className={`font-semibold ${(cohort.supplyGap || 0) < 0 ? 'text-red-400' : 'text-green-400'}`}>
                            {(cohort.supplyGap || 0) > 0 ? '+' : ''}{cohort.supplyGap || 0}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-1 rounded-lg text-xs font-semibold ${getRiskColor(cohort.riskLevel || 'low')}`}>
                            {(cohort.riskLevel || 'low').toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {cohorts.length === 0 && (
                  <div className="text-center py-8 text-gray-400">No cohort data available</div>
                )}
              </div>
            </div>

            {/* Active Interviews */}
            <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                  <Video className="w-5 h-5 text-purple-400" />
                </div>
                <h3 className="text-2xl font-bold text-white">Active Interviews ({interviews.length})</h3>
              </div>
              {loadingInterviews ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-cosmos-500/30 border-t-cosmos-500 mx-auto mb-4"></div>
                  <p className="text-gray-300">Loading interviews...</p>
                </div>
              ) : interviews.length > 0 ? (
                <div className="space-y-4">
                  {interviews.map((interview: any, idx: number) => (
                    <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-bold text-white text-lg mb-2">Interview Round {interview.roundNumber || 1}</h4>
                          <p className="text-sm text-gray-300 mb-1">
                            Type: <span className="capitalize">{interview.interviewType || 'video'}</span>
                          </p>
                          <p className="text-sm text-gray-400 mb-1">
                            Status: <span className={`font-semibold ${
                              interview.status === 'in_progress' ? 'text-green-400' :
                              interview.status === 'scheduled' ? 'text-yellow-400' :
                              'text-gray-400'
                            }`}>
                              {interview.status?.replace('_', ' ').toUpperCase() || 'SCHEDULED'}
                            </span>
                          </p>
                          {interview.participants && interview.participants.length > 0 && (
                            <p className="text-xs text-gray-500 mt-2">
                              {interview.participants.length} participant{interview.participants.length > 1 ? 's' : ''} • 
                              {interview.participants.filter((p: any) => p.role === 'student').length > 0 && ' Student: ' + interview.participants.find((p: any) => p.role === 'student')?.name}
                              {interview.participants.filter((p: any) => p.role === 'recruiter').length > 0 && ' • Recruiter: ' + interview.participants.find((p: any) => p.role === 'recruiter')?.name}
                            </p>
                          )}
                        </div>
                        <Link
                          href={`/interviews/${interview.roomId || interview.id}`}
                          className="px-5 py-3 cosmos-button text-white rounded-xl text-sm font-semibold transition-all hover:scale-105 flex items-center gap-2"
                        >
                          <Video className="w-4 h-4" />
                          Join Interview
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                    <Video className="w-8 h-8 text-gray-400" />
                  </div>
                  <p className="text-gray-300 text-lg mb-2">No active interviews</p>
                  <p className="text-gray-400 text-sm">You can join any ongoing interview as an observer</p>
                </div>
              )}
            </div>

            {/* Matching Statistics */}
            {matchingStats && (
              <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center">
                    <Target className="w-5 h-5 text-green-400" />
                  </div>
                  <h3 className="text-2xl font-bold text-white">Intelligent Job Matching Statistics</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-6">
                  <div className="glass-medium border-2 border-cosmos-500/30 p-6 rounded-2xl hover:border-cosmos-500/50 hover:scale-105 transition-all duration-300 group">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Total Matches</div>
                    <div className="text-4xl font-bold nebula-text group-hover:scale-110 transition-transform">
                      {matchingStats.totalMatches || 0}
                    </div>
                  </div>
                  <div className="glass-medium border-2 border-green-500/30 p-6 rounded-2xl hover:border-green-500/50 hover:scale-105 transition-all duration-300 group">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Avg Match Score</div>
                    <div className="text-4xl font-bold text-green-400 group-hover:scale-110 transition-transform">
                      {((matchingStats.averageMatchScore || 0) * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div className="glass-medium border-2 border-blue-500/30 p-6 rounded-2xl hover:border-blue-500/50 hover:scale-105 transition-all duration-300 group">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Students w/ Resumes</div>
                    <div className="text-4xl font-bold text-blue-400 group-hover:scale-110 transition-transform">
                      {matchingStats.studentsWithResumes || 0}
                    </div>
                  </div>
                  <div className="glass-medium border-2 border-purple-500/30 p-6 rounded-2xl hover:border-purple-500/50 hover:scale-105 transition-all duration-300 group">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Total Resumes</div>
                    <div className="text-4xl font-bold text-purple-400 group-hover:scale-110 transition-transform">
                      {matchingStats.totalResumes || 0}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
                  <div className="glass-medium border-2 border-green-500/30 p-5 rounded-2xl">
                    <div className="text-sm text-gray-300 mb-2 font-medium">High Matches (&gt;80%)</div>
                    <div className="text-3xl font-bold text-green-400">{matchingStats.highMatches || 0}</div>
                  </div>
                  <div className="glass-medium border-2 border-yellow-500/30 p-5 rounded-2xl">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Medium Matches (60-80%)</div>
                    <div className="text-3xl font-bold text-yellow-400">{matchingStats.mediumMatches || 0}</div>
                  </div>
                  <div className="glass-medium border-2 border-red-500/30 p-5 rounded-2xl">
                    <div className="text-sm text-gray-300 mb-2 font-medium">Low Matches (&lt;60%)</div>
                    <div className="text-3xl font-bold text-red-400">{matchingStats.lowMatches || 0}</div>
                  </div>
                </div>

                {matchingStats.topRoles && matchingStats.topRoles.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-bold text-white mb-4">Top Matching Roles</h4>
                    <div className="space-y-3">
                      {matchingStats.topRoles.map((role: any, idx: number) => (
                        <div key={idx} className="glass-medium border-2 border-white/10 rounded-xl p-4 hover:border-cosmos-500/50 transition-all">
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <h5 className="font-semibold text-white">{role.role}</h5>
                              <p className="text-sm text-gray-400">{role.matches} matches</p>
                            </div>
                            <div className="text-right">
                              <div className="text-2xl font-bold nebula-text">
                                {((role.avgScore || 0) * 100).toFixed(0)}%
                              </div>
                              <div className="text-xs text-gray-400">Avg Score</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {matchingStats.recentMatches && matchingStats.recentMatches.length > 0 && (
                  <div>
                    <h4 className="text-lg font-bold text-white mb-4">Recent Matches</h4>
                    <div className="space-y-3">
                      {matchingStats.recentMatches.map((match: any, idx: number) => (
                        <div key={idx} className="glass-medium border-2 border-white/10 rounded-xl p-4 hover:border-cosmos-500/50 transition-all">
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <h5 className="font-semibold text-white">{match.studentName}</h5>
                              <p className="text-sm text-gray-400">{match.jobTitle}</p>
                              <p className="text-xs text-gray-500 mt-1">
                                {new Date(match.date).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <div className="text-2xl font-bold nebula-text">
                                {((match.score || 0) * 100).toFixed(0)}%
                              </div>
                              <div className="text-xs text-gray-400">Match Score</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Job Approvals Tab */}
        {activeTab === 'jobs' && (
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <h3 className="text-xl font-semibold text-white mb-4">Pending Job Approvals</h3>
            <div className="space-y-4">
              {pendingJobs.map((job) => (
                <div key={job.id} className="glass border border-white/10 rounded-xl p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-semibold text-white text-lg">{job.title}</h4>
                      <p className="text-sm text-gray-400 mt-1">{job.description}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Posted: {new Date(job.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleJobReview(job.id, 'approved')}
                        className="cosmos-button text-white px-4 py-2 rounded-lg text-sm"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleJobReview(job.id, 'rejected')}
                        className="glass border border-red-500/30 text-red-300 px-4 py-2 rounded-lg text-sm hover:bg-red-500/10"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {pendingJobs.length === 0 && (
                <div className="text-center py-8 text-gray-400">No pending job approvals</div>
              )}
            </div>
          </div>
        )}

        {/* Policies Tab */}
        {activeTab === 'policies' && (
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-white">Placement Policies</h3>
              <button className="cosmos-button text-white px-4 py-2 rounded-lg text-sm">
                Create Policy
              </button>
            </div>
            <div className="space-y-4">
              {policies.map((policy) => (
                <div key={policy.id} className="glass border border-white/10 rounded-xl p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-semibold text-white">{policy.policyType}</h4>
                      <p className="text-sm text-gray-400 mt-1">
                        {JSON.stringify(policy.policyConfig)}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded-lg text-xs ${policy.isActive ? 'bg-green-500/30 text-green-300' : 'bg-gray-500/30 text-gray-400'}`}>
                      {policy.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              ))}
              {policies.length === 0 && (
                <div className="text-center py-8 text-gray-400">No policies configured</div>
              )}
            </div>
          </div>
        )}

        {/* AI Agents Tab */}
        {activeTab === 'agents' && (
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <h3 className="text-xl font-semibold text-white mb-4">AI Agent Governance</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {agents.map((agent) => {
                const governance = agentGovernance[agent.id] || {}
                return (
                  <div key={agent.id} className="glass border border-white/10 rounded-xl p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-semibold text-white">{agent.name}</h4>
                        <p className="text-xs text-gray-400 mt-1">ID: {agent.id}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-xs ${
                        governance.isPaused 
                          ? 'bg-yellow-500/30 text-yellow-300' 
                          : 'bg-green-500/30 text-green-300'
                      }`}>
                        {governance.isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>
                    <div className="text-sm text-gray-400 mb-3">
                      <div>Overrides: {governance.overrideCount || 0}</div>
                    </div>
                    <div className="flex gap-2">
                      {governance.isPaused ? (
                        <button
                          onClick={() => handleAgentResume(agent.id)}
                          className="flex items-center gap-2 glass border border-green-500/30 text-green-300 px-3 py-2 rounded-lg text-sm hover:bg-green-500/10"
                        >
                          <Play className="w-4 h-4" />
                          Resume
                        </button>
                      ) : (
                        <button
                          onClick={() => handleAgentPause(agent.id)}
                          className="flex items-center gap-2 glass border border-yellow-500/30 text-yellow-300 px-3 py-2 rounded-lg text-sm hover:bg-yellow-500/10"
                        >
                          <Pause className="w-4 h-4" />
                          Pause
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            {agents.length === 0 && (
              <div className="text-center py-8 text-gray-400">No agents available</div>
            )}
          </div>
        )}

        {/* Policy Simulator Tab */}
        {activeTab === 'simulator' && (
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <h3 className="text-xl font-semibold text-white mb-4">Policy Simulator</h3>
            <p className="text-gray-400 mb-6">
              Test policy changes before implementing them. See impact on students, jobs, and readiness.
            </p>
            <div className="glass border border-white/10 rounded-xl p-6">
              <h4 className="font-semibold text-white mb-4">Simulate Policy Impact</h4>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Policy Type</label>
                  <select className="w-full glass border border-white/20 rounded-xl px-4 py-2 text-white bg-transparent">
                    <option value="cgpa">CGPA Minimum</option>
                    <option value="branch">Branch Filter</option>
                    <option value="cap">Application Cap</option>
                  </select>
                </div>
                <button className="cosmos-button text-white px-6 py-3 rounded-xl">
                  Run Simulation
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
