'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { Search, Users, TrendingUp, AlertTriangle, Briefcase, Target, FileText, Eye, Video, Phone } from 'lucide-react'

export default function RecruiterDashboard() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [candidates, setCandidates] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [selectedRole, setSelectedRole] = useState<string>('')
  const [biasMetrics, setBiasMetrics] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [jobMatches, setJobMatches] = useState<any[]>([])
  const [selectedJobId, setSelectedJobId] = useState<string>('')
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [interviews, setInterviews] = useState<any[]>([])
  const [loadingInterviews, setLoadingInterviews] = useState(false)
  const [searchParams, setSearchParams] = useState({
    minReadiness: 0.7,
    maxVolatility: 0.5,
    excludeCgpa: false,
  })

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    } else if (user && user.role !== 'recruiter') {
      router.push('/')
    }
  }, [user, authLoading, router])

  // Mock demo data for demo recruiter - dynamically filtered based on search params
  const getMockDemoData = (filters?: { roleId?: string; minReadiness?: number; maxVolatility?: number }) => {
    if (user?.id === 'demo_recruiter_1') {
      const minReadiness = filters?.minReadiness ?? searchParams.minReadiness ?? 0.7
      const maxVolatility = filters?.maxVolatility ?? searchParams.maxVolatility ?? 0.5
      const roleId = filters?.roleId ?? selectedRole
      
      // Base candidate pool
      const allCandidates = [
        {
          student: {
            id: 'demo_student_1',
            name: 'Arnav Puggal',
            collegeName: 'Tech University',
            department: 'Computer Science',
            cgpa: 8.5,
          },
          readinessScore: 0.85,
          volatilityScore: 0.3,
          evidenceCount: 24,
          failureRecoveryRate: 0.92,
          skillSignals: [
            { name: 'JavaScript', score: 0.9 },
            { name: 'React', score: 0.88 },
            { name: 'Node.js', score: 0.85 },
            { name: 'TypeScript', score: 0.8 },
          ],
          trajectory: {
            roleId: roleId || 'role_1',
            dataPoints: [
              { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.7 },
              { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.75 },
              { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.8 },
              { timestamp: new Date().toISOString(), readinessScore: 0.85 },
            ],
          },
        },
        {
          student: {
            id: 'student_2',
            name: 'Sarah Chen',
            collegeName: 'Tech University',
            department: 'Computer Science',
            cgpa: 8.2,
          },
          readinessScore: 0.78,
          volatilityScore: 0.35,
          evidenceCount: 18,
          failureRecoveryRate: 0.85,
          skillSignals: [
            { name: 'Python', score: 0.85 },
            { name: 'Machine Learning', score: 0.8 },
            { name: 'SQL', score: 0.75 },
          ],
          trajectory: {
            roleId: roleId || 'role_2',
            dataPoints: [
              { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.65 },
              { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.7 },
              { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.75 },
              { timestamp: new Date().toISOString(), readinessScore: 0.78 },
            ],
          },
        },
        {
          student: {
            id: 'student_3',
            name: 'Michael Kumar',
            collegeName: 'Tech University',
            department: 'Data Science',
            cgpa: 7.8,
          },
          readinessScore: 0.72,
          volatilityScore: 0.4,
          evidenceCount: 15,
          failureRecoveryRate: 0.65,
          skillSignals: [
            { name: 'Python', score: 0.8 },
            { name: 'Data Analysis', score: 0.75 },
            { name: 'Statistics', score: 0.7 },
          ],
          trajectory: {
            roleId: roleId || 'role_2',
            dataPoints: [
              { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.6 },
              { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.65 },
              { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.7 },
              { timestamp: new Date().toISOString(), readinessScore: 0.72 },
            ],
          },
        },
        {
          student: {
            id: 'student_4',
            name: 'Priya Sharma',
            collegeName: 'Engineering College',
            department: 'Computer Science',
            cgpa: 9.1,
          },
          readinessScore: 0.92,
          volatilityScore: 0.25,
          evidenceCount: 32,
          failureRecoveryRate: 0.95,
          skillSignals: [
            { name: 'React', score: 0.95 },
            { name: 'TypeScript', score: 0.9 },
            { name: 'Node.js', score: 0.88 },
          ],
          trajectory: {
            roleId: roleId || 'role_1',
            dataPoints: [
              { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.8 },
              { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.85 },
              { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.9 },
              { timestamp: new Date().toISOString(), readinessScore: 0.92 },
            ],
          },
        },
        {
          student: {
            id: 'student_5',
            name: 'Raj Patel',
            collegeName: 'Tech University',
            department: 'Data Science',
            cgpa: 7.5,
          },
          readinessScore: 0.65,
          volatilityScore: 0.55,
          evidenceCount: 12,
          failureRecoveryRate: 0.6,
          skillSignals: [
            { name: 'Python', score: 0.7 },
            { name: 'Machine Learning', score: 0.65 },
          ],
          trajectory: {
            roleId: roleId || 'role_2',
            dataPoints: [
              { timestamp: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.55 },
              { timestamp: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.6 },
              { timestamp: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), readinessScore: 0.63 },
              { timestamp: new Date().toISOString(), readinessScore: 0.65 },
            ],
          },
        },
      ]
      
      // Filter candidates based on search params
      const filteredCandidates = allCandidates.filter(candidate => {
        const meetsReadiness = candidate.readinessScore >= minReadiness
        const meetsVolatility = candidate.volatilityScore <= maxVolatility
        return meetsReadiness && meetsVolatility
      })
      
      return {
        roles: [
          { id: 'role_1', name: 'Software Engineer', requiredSkills: ['React', 'Node.js', 'TypeScript'], minCgpa: 7.0, minReadiness: 0.7, maxVolatility: 0.5 },
          { id: 'role_2', name: 'Data Scientist', requiredSkills: ['Python', 'Machine Learning', 'SQL'], minCgpa: 7.5, minReadiness: 0.75, maxVolatility: 0.4 },
          { id: 'role_3', name: 'Product Manager', requiredSkills: ['Product Management', 'Communication', 'Analytics'], minCgpa: 7.0, minReadiness: 0.7, maxVolatility: 0.5 },
        ],
        biasMetrics: {
          falseNegatives: 12,
          falsePositives: 5,
          biasDelta: 0.15,
          totalSimulations: 8,
        },
        mockCandidates: filteredCandidates,
      }
    }
    return null
  }

  const fetchJobMatches = useCallback(async () => {
    if (!selectedJobId) return
    
    setLoadingMatches(true)
    try {
      const response = await api.get(`/api/matching/job/${selectedJobId}/candidates`)
      setJobMatches(response.data.candidates || [])
    } catch (error: any) {
      // Handle gracefully - might not have matches yet
      if (error.response?.status !== 404) {
        console.error('Failed to fetch job matches:', error)
      }
      // For demo recruiter, use mock data
      if (user?.id === 'demo_recruiter_1') {
        setJobMatches([
          {
            studentId: 'demo_student_1',
            studentName: 'Arnav Puggal',
            studentEmail: 'student@signalbridge.test',
            matchScore: 0.88,
            breakdown: {
              skillMatch: 0.90,
              experienceMatch: 0.85,
              educationMatch: 0.90,
              culturalFit: 0.85,
              overallFit: 0.88,
            },
            strengths: [
              'Strong React and Node.js experience',
              'Internship experience at TechCorp',
              'Good understanding of modern JavaScript ecosystem',
            ],
            aiAnalysis: {
              summary: 'Excellent match! Strong alignment with required skills and experience. The candidate demonstrates solid full-stack development capabilities with React and Node.js.',
            },
          },
        ])
      } else {
        setJobMatches([])
      }
    } finally {
      setLoadingMatches(false)
    }
  }, [selectedJobId, user])

  useEffect(() => {
    if (user && user.role === 'recruiter') {
      const mockData = getMockDemoData()
      if (mockData) {
        // Set mock data immediately for demo user
        setRoles(mockData.roles)
        if (!selectedRole && mockData.roles.length > 0) {
          setSelectedRole(mockData.roles[0].id)
          setSelectedJobId(mockData.roles[0].id) // Set job ID for matching
        }
        setBiasMetrics(mockData.biasMetrics)
        setCandidates(mockData.mockCandidates)
        setLoading(false)
      } else {
        fetchRoles()
        fetchBiasMetrics()
      }
    }
  }, [user])

  useEffect(() => {
    if (selectedJobId && user && user.role === 'recruiter') {
      fetchJobMatches()
    }
  }, [selectedJobId, user, fetchJobMatches])

  useEffect(() => {
    if (user && user.role === 'recruiter') {
      fetchInterviews()
    }
  }, [user])

  const fetchInterviews = async () => {
    setLoadingInterviews(true)
    try {
      const response = await api.get('/api/video-interviews/active')
      setInterviews(response.data.sessions || [])
    } catch (error: any) {
      // Handle gracefully - might not have interviews yet
      if (error.response?.status !== 404) {
        console.error('Failed to fetch interviews:', error)
      }
      // For demo recruiter, use mock data
      if (user?.id === 'demo_recruiter_1') {
        setInterviews([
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
        ])
      } else {
        setInterviews([])
      }
    } finally {
      setLoadingInterviews(false)
    }
  }

  // Auto-update candidates when filters change for demo recruiter
  useEffect(() => {
    if (user?.id === 'demo_recruiter_1' && selectedRole) {
      const mockData = getMockDemoData({ roleId: selectedRole, minReadiness: searchParams.minReadiness, maxVolatility: searchParams.maxVolatility })
      if (mockData) {
        setCandidates(mockData.mockCandidates)
      }
    }
  }, [selectedRole, searchParams.minReadiness, searchParams.maxVolatility, user])

  const fetchRoles = async () => {
    try {
      const response = await api.get('/api/recruiters/roles')
      setRoles(response.data.roles || [])
      if (response.data.roles && response.data.roles.length > 0) {
        setSelectedRole(response.data.roles[0].id)
      }
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setRoles(mockData.roles)
          setSelectedRole(mockData.roles[0].id)
        } else {
          setRoles([
            { id: 'role_1', name: 'Software Engineer' },
            { id: 'role_2', name: 'Data Scientist' },
            { id: 'role_3', name: 'Product Manager' },
          ])
          setSelectedRole('role_1')
        }
      } else {
        console.error('Failed to fetch roles:', error)
      }
    }
  }

  const fetchBiasMetrics = async () => {
    try {
      const response = await api.get('/api/recruiters/bias-metrics')
      setBiasMetrics(response.data.metrics)
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED')) {
        const mockData = getMockDemoData()
        if (mockData) {
          setBiasMetrics(mockData.biasMetrics)
        }
      } else {
        console.error('Failed to fetch bias metrics:', error)
      }
    }
  }

  const searchCandidates = async () => {
    if (!selectedRole) return
    
    // For demo recruiter, use mock data immediately (no API call needed)
    if (user?.id === 'demo_recruiter_1') {
      const mockData = getMockDemoData({ roleId: selectedRole, minReadiness: searchParams.minReadiness, maxVolatility: searchParams.maxVolatility })
      if (mockData) {
        setCandidates(mockData.mockCandidates)
        return
      }
    }
    
    setLoading(true)
    try {
      const response = await api.post('/api/recruiters/search', {
        roleId: selectedRole,
        ...searchParams,
      })
      setCandidates(response.data.candidates || [])
    } catch (error: any) {
      // Fallback to mock data on error
      if (error.code === 'ERR_NETWORK' || error.message?.includes('CONNECTION_REFUSED') || error.response?.status === 403) {
        const mockData = getMockDemoData({ roleId: selectedRole, minReadiness: searchParams.minReadiness, maxVolatility: searchParams.maxVolatility })
        if (mockData) {
          setCandidates(mockData.mockCandidates)
        }
      } else {
        // Don't log 403 errors for demo users - they're expected
        if (error.response?.status !== 403 || user?.id !== 'demo_recruiter_1') {
          console.error('Failed to search candidates:', error)
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const runSimulation = async (simulationType: string) => {
    if (!selectedRole) return
    
    try {
      await api.post('/api/recruiters/simulate', {
        roleId: selectedRole,
        simulationType,
      })
      await fetchBiasMetrics()
      // Don't show alert - just update metrics silently
    } catch (error: any) {
      console.error('Simulation failed:', error)
      // For demo users, show success even if backend fails
      if (user?.id === 'demo_recruiter_1') {
        // Update mock metrics
        const mockData = getMockDemoData()
        if (mockData) {
          setBiasMetrics({
            ...mockData.biasMetrics,
            totalSimulations: (mockData.biasMetrics.totalSimulations || 0) + 1,
          })
        }
      } else {
        // Only show error for real users
        alert('Simulation failed. Please try again.')
      }
    }
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen relative">
      <nav className="glass-strong fixed top-0 left-0 right-0 z-50 border-b border-white/10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-nebula-500 to-cosmos-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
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
        <div className="mb-10 fade-in">
          <h2 className="text-5xl font-bold text-white mb-3">Recruiter Dashboard</h2>
          <p className="text-gray-300 text-lg">Find candidates by capability, not credentials</p>
        </div>

        {/* Search Section */}
        <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-nebula-500 to-cosmos-500 flex items-center justify-center stellar-glow">
              <Search className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-white">Search Candidates</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-6">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-3">Role</label>
              <select
                value={selectedRole}
                onChange={(e) => {
                  setSelectedRole(e.target.value)
                }}
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              >
                <option value="" className="bg-gray-900">Select a role</option>
                {roles.map(role => (
                  <option key={role.id} value={role.id} className="bg-gray-900">{role.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-3">Min Readiness</label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={searchParams.minReadiness}
                onChange={(e) => {
                  setSearchParams({ ...searchParams, minReadiness: parseFloat(e.target.value) })
                }}
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-3">Max Volatility</label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={searchParams.maxVolatility}
                onChange={(e) => {
                  setSearchParams({ ...searchParams, maxVolatility: parseFloat(e.target.value) })
                }}
                className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-3 cursor-pointer glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 w-full hover:border-cosmos-500/50 transition-all">
                <input
                  type="checkbox"
                  checked={searchParams.excludeCgpa}
                  onChange={(e) => setSearchParams({ ...searchParams, excludeCgpa: e.target.checked })}
                  className="w-5 h-5 rounded border-white/20 bg-transparent text-cosmos-500 focus:ring-cosmos-500"
                />
                <span className="text-sm text-gray-300 font-medium">Exclude CGPA filter</span>
              </label>
            </div>
          </div>
          <button
            onClick={searchCandidates}
            disabled={!selectedRole}
            className="cosmos-button text-white px-8 py-4 rounded-2xl disabled:opacity-50 font-semibold text-base transition-all hover:scale-105 disabled:hover:scale-100"
          >
            <Search className="inline w-5 h-5 mr-2" />
            Search Candidates
          </button>
        </div>

        {/* Bias Metrics */}
        {biasMetrics && (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Counterfactual Hiring Insights</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-6">
              <div className="glass-medium border-2 border-red-500/30 p-6 rounded-2xl hover:border-red-500/50 hover:scale-105 transition-all duration-300 group">
                <div className="text-sm text-gray-300 mb-2 font-medium">False Negatives</div>
                <div className="text-4xl font-bold text-red-400 group-hover:scale-110 transition-transform">{biasMetrics.falseNegatives || 0}</div>
              </div>
              <div className="glass-medium border-2 border-yellow-500/30 p-6 rounded-2xl hover:border-yellow-500/50 hover:scale-105 transition-all duration-300 group">
                <div className="text-sm text-gray-300 mb-2 font-medium">False Positives</div>
                <div className="text-4xl font-bold text-yellow-400 group-hover:scale-110 transition-transform">{biasMetrics.falsePositives || 0}</div>
              </div>
              <div className="glass-medium border-2 border-cosmos-500/30 p-6 rounded-2xl hover:border-cosmos-500/50 hover:scale-105 transition-all duration-300 group">
                <div className="text-sm text-gray-300 mb-2 font-medium">Bias Delta</div>
                <div className="text-4xl font-bold nebula-text group-hover:scale-110 transition-transform">
                  {(biasMetrics.biasDelta || 0).toFixed(2)}
                </div>
              </div>
              <div className="glass-medium border-2 border-green-500/30 p-6 rounded-2xl hover:border-green-500/50 hover:scale-105 transition-all duration-300 group">
                <div className="text-sm text-gray-300 mb-2 font-medium">Total Simulations</div>
                <div className="text-4xl font-bold text-green-400 group-hover:scale-110 transition-transform">{biasMetrics.totalSimulations || 0}</div>
              </div>
            </div>
            <div className="flex gap-3 flex-wrap">
              <button
                onClick={() => runSimulation('with_cgpa')}
                className="glass-strong border-2 border-white/20 text-white px-5 py-3 rounded-2xl hover:bg-white/10 text-sm font-semibold transition-all duration-300 hover:scale-105"
              >
                Simulate: With CGPA
              </button>
              <button
                onClick={() => runSimulation('without_cgpa')}
                className="glass-strong border-2 border-white/20 text-white px-5 py-3 rounded-2xl hover:bg-white/10 text-sm font-semibold transition-all duration-300 hover:scale-105"
              >
                Simulate: Without CGPA
              </button>
              <button
                onClick={() => runSimulation('with_college')}
                className="glass-strong border-2 border-white/20 text-white px-5 py-3 rounded-2xl hover:bg-white/10 text-sm font-semibold transition-all duration-300 hover:scale-105"
              >
                Simulate: With College Filter
              </button>
              <button
                onClick={() => runSimulation('without_college')}
                className="glass-strong border-2 border-white/20 text-white px-5 py-3 rounded-2xl hover:bg-white/10 text-sm font-semibold transition-all duration-300 hover:scale-105"
              >
                Simulate: Without College Filter
              </button>
            </div>
          </div>
        )}

        {/* Job Matching Section */}
        <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center">
              <Target className="w-5 h-5 text-green-400" />
            </div>
            <h3 className="text-2xl font-bold text-white">Intelligent Job Matching</h3>
          </div>
          
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-300 mb-3">Select Job to View Matches</label>
            <select
              value={selectedJobId}
              onChange={(e) => {
                setSelectedJobId(e.target.value)
                if (e.target.value) {
                  fetchJobMatches()
                }
              }}
              className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-white bg-transparent focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
            >
              <option value="" className="bg-gray-900">Select a job posting</option>
              {roles.map(role => (
                <option key={role.id} value={role.id} className="bg-gray-900">{role.name} - {role.companyName || 'Your Company'}</option>
              ))}
            </select>
          </div>

          {loadingMatches ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-cosmos-500/30 border-t-cosmos-500 mx-auto mb-4"></div>
              <p className="text-gray-300">Loading candidate matches...</p>
            </div>
          ) : selectedJobId && jobMatches.length > 0 ? (
            <div className="space-y-4">
              {jobMatches.map((match: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h4 className="font-bold text-white text-lg mb-1">{match.studentName}</h4>
                      <p className="text-sm text-gray-300">{match.studentEmail}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold nebula-text mb-1">
                        {(match.matchScore * 100).toFixed(0)}%
                      </div>
                      <div className="text-xs text-gray-400">Match Score</div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <div className="text-xs text-gray-400 mb-1">Skills</div>
                      <div className="text-sm text-white font-semibold">{(match.breakdown?.skillMatch * 100 || 0).toFixed(0)}%</div>
                    </div>
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <div className="text-xs text-gray-400 mb-1">Experience</div>
                      <div className="text-sm text-white font-semibold">{(match.breakdown?.experienceMatch * 100 || 0).toFixed(0)}%</div>
                    </div>
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <div className="text-xs text-gray-400 mb-1">Education</div>
                      <div className="text-sm text-white font-semibold">{(match.breakdown?.educationMatch * 100 || 0).toFixed(0)}%</div>
                    </div>
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <div className="text-xs text-gray-400 mb-1">Cultural Fit</div>
                      <div className="text-sm text-white font-semibold">{(match.breakdown?.culturalFit * 100 || 0).toFixed(0)}%</div>
                    </div>
                    <div className="glass-light px-3 py-2 rounded-lg">
                      <div className="text-xs text-gray-400 mb-1">Overall</div>
                      <div className="text-sm text-white font-semibold">{(match.breakdown?.overallFit * 100 || 0).toFixed(0)}%</div>
                    </div>
                  </div>

                  {match.strengths && match.strengths.length > 0 && (
                    <div className="mb-4">
                      <h5 className="text-sm font-bold text-white mb-2">Strengths:</h5>
                      <div className="flex flex-wrap gap-2">
                        {match.strengths.slice(0, 3).map((strength: string, sIdx: number) => (
                          <span key={sIdx} className="text-xs glass-light border border-green-500/30 text-green-300 px-3 py-1.5 rounded-lg font-medium">
                            {strength}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {match.aiAnalysis && (
                    <div className="glass-light rounded-xl p-4 mb-4">
                      <p className="text-sm text-gray-300">{match.aiAnalysis.summary}</p>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <button
                      onClick={async () => {
                        try {
                          const resumeRes = await api.get(`/api/matching/student/${match.studentId}/resume`)
                          if (resumeRes.data && resumeRes.data.resume) {
                            // Open resume in a modal or new page
                            window.open(`/resume/${match.studentId}`, '_blank')
                          }
                        } catch (error) {
                          alert('Resume not available for this candidate')
                        }
                      }}
                      className="px-4 py-2 glass-medium border border-white/20 text-gray-300 hover:text-white rounded-xl hover:bg-white/10 transition-all text-sm font-semibold flex items-center gap-2"
                    >
                      <FileText className="w-4 h-4" />
                      View Resume
                    </button>
                    <button
                      onClick={() => {
                        // Navigate to candidate profile or create workflow
                        router.push(`/candidates/${match.studentId}`)
                      }}
                      className="px-4 py-2 cosmos-button text-white rounded-xl text-sm font-semibold transition-all hover:scale-105"
                    >
                      View Profile
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : selectedJobId ? (
            <div className="text-center py-8">
              <p className="text-gray-300">No candidate matches found for this job yet.</p>
              <p className="text-gray-400 text-sm mt-2">Matches will appear here as students apply and get analyzed.</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-300">Select a job posting to view intelligent candidate matches</p>
            </div>
          )}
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
                      <p className="text-sm text-gray-400">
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
                          {interview.participants.length} participant{interview.participants.length > 1 ? 's' : ''}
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
              <p className="text-gray-400 text-sm">Interviews you create or join will appear here</p>
            </div>
          )}
        </div>

        {/* Candidates List */}
        <div className="cosmos-card p-8 rounded-3xl fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="text-2xl font-bold text-white">Candidates ({candidates.length})</h3>
          </div>
          <div className="space-y-4">
            {candidates.map((candidate, idx) => (
              <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h4 className="font-bold text-white text-lg mb-1">{candidate.student.name}</h4>
                    <p className="text-sm text-gray-300">{candidate.student.collegeName} • {candidate.student.department}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold nebula-text">
                      {(candidate.readinessScore * 100).toFixed(1)}%
                    </div>
                    <div className="text-xs text-gray-400">Readiness</div>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                  <div className="glass-light px-3 py-2 rounded-lg">
                    <span className="text-gray-400">Volatility:</span>
                    <span className={`ml-2 font-semibold ${candidate.volatilityScore > 0.5 ? 'text-red-400' : 'text-green-400'}`}>
                      {(candidate.volatilityScore * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="glass-light px-3 py-2 rounded-lg">
                    <span className="text-gray-400">Evidence:</span>
                    <span className="ml-2 font-semibold text-white">{candidate.evidenceCount}</span>
                  </div>
                  <div className="glass-light px-3 py-2 rounded-lg">
                    <span className="text-gray-400">Recovery:</span>
                    <span className="ml-2 font-semibold text-white">
                      {(candidate.failureRecoveryRate * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
                {candidate.trajectory && candidate.trajectory.dataPoints.length > 0 && (
                  <div className="mt-4">
                    <ResponsiveContainer width="100%" height={150}>
                      <LineChart data={candidate.trajectory.dataPoints}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis 
                          dataKey="timestamp" 
                          tickFormatter={(value) => new Date(value).toLocaleDateString()}
                          stroke="rgba(255,255,255,0.5)"
                        />
                        <YAxis domain={[0, 1]} hide />
                        <Tooltip 
                          formatter={(value: number) => `${(value * 100).toFixed(1)}%`}
                          contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '12px' }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="readinessScore" 
                          stroke="#6366f1" 
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            ))}
            {candidates.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-300">No candidates found. Try adjusting your search criteria.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

