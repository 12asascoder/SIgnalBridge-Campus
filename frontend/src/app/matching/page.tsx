'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle, FileText, Briefcase, Target, Lightbulb, X, Upload } from 'lucide-react'

export default function MatchingPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [resume, setResume] = useState<any>(null)
  const [matches, setMatches] = useState<any[]>([])
  const [topJobs, setTopJobs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [parsing, setParsing] = useState(false)
  const [resumeText, setResumeText] = useState('')
  const [showUpload, setShowUpload] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    } else if (user && user.role !== 'student') {
      router.push('/')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user && user.role === 'student') {
      fetchData()
    }
  }, [user])

  const fetchData = async () => {
    setLoading(true)
    try {
      // Fetch resume
      try {
        const resumeRes = await api.get('/api/matching/resume')
        if (resumeRes.data && resumeRes.data.resume) {
          setResume(resumeRes.data.resume)
        } else {
          setResume(null)
        }
      } catch (error: any) {
        // Handle errors gracefully - no resume is fine for new users
        console.warn('No resume found or error fetching resume:', error.response?.status || error.message)
        setResume(null)
      }

      // Fetch matches
      try {
        const matchesRes = await api.get('/api/matching/matches')
        if (matchesRes.data && matchesRes.data.matches) {
          setMatches(matchesRes.data.matches || [])
        }
      } catch (error: any) {
        // Handle gracefully - matches might not exist yet
        if (error.response?.status !== 404) {
          console.error('Failed to fetch matches:', error)
        }
        setMatches([])
      }

      // Fetch top jobs
      try {
        const jobsRes = await api.get('/api/matching/top-jobs?limit=10')
        if (jobsRes.data && jobsRes.data.jobs) {
          setTopJobs(jobsRes.data.jobs || [])
        }
      } catch (error: any) {
        // Handle gracefully - top jobs might not exist yet
        if (error.response?.status !== 404) {
          console.error('Failed to fetch top jobs:', error)
        }
        setTopJobs([])
      }
    } catch (error: any) {
      console.error('Error fetching matching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleParseResume = async () => {
    if (!resumeText.trim()) {
      alert('Please enter your resume text')
      return
    }

    setParsing(true)
    try {
      const response = await api.post('/api/matching/parse-resume', {
        resumeText: resumeText.trim(),
      })
      setResume(response.data.resume)
      setResumeText('')
      setShowUpload(false)
      // Refresh matches after parsing
      await fetchData()
    } catch (error: any) {
      console.error('Failed to parse resume:', error)
      alert(`Failed to parse resume: ${error.response?.data?.error || error.message}`)
    } finally {
      setParsing(false)
    }
  }

  const handleMatchJob = async (jobPostingId: string) => {
    try {
      const response = await api.post('/api/matching/match-job', {
        jobPostingId,
      })
      // Refresh matches
      await fetchData()
      alert('Job matched successfully! Check your matches below.')
    } catch (error: any) {
      console.error('Failed to match job:', error)
      alert(`Failed to match job: ${error.response?.data?.error || error.message}`)
    }
  }

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center scale-in">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-cosmos-500/30 border-t-cosmos-500 mx-auto mb-6 stellar-glow"></div>
          <p className="text-gray-300 text-lg mb-2">Loading matching data...</p>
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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-lg">S</span>
              </div>
              <span className="text-3xl font-bold nebula-text">SignalBridge</span>
            </Link>
            <div className="flex items-center gap-6">
              <Link
                href="/dashboard/student"
                className="glass-medium border border-white/20 text-gray-300 hover:text-white px-4 py-2 rounded-xl hover:bg-white/10 transition-all"
              >
                Dashboard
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
          <h2 className="text-5xl font-bold text-white mb-3">Resume & Job Matching</h2>
          <p className="text-gray-300 text-lg">Parse your resume, get intelligent job matches, and receive personalized suggestions</p>
        </div>

        {/* Resume Upload/Parse Section */}
        {!resume && (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-white">Upload & Parse Your Resume</h3>
            </div>
            {!showUpload ? (
              <div className="text-center py-8">
                <p className="text-gray-300 mb-6">Get started by uploading and parsing your resume</p>
                <button
                  onClick={() => setShowUpload(true)}
                  className="px-6 py-3 cosmos-button text-white rounded-xl font-semibold transition-all hover:scale-105 flex items-center gap-2 mx-auto"
                >
                  <Upload className="w-5 h-5" />
                  Upload Resume
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-300 font-medium mb-2">Paste your resume text here:</label>
                  <textarea
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    placeholder="Paste your resume content here. Our AI will extract structured data, skills, and provide analysis..."
                    className="w-full glass-medium border border-white/20 rounded-xl p-4 text-white placeholder-gray-500 focus:outline-none focus:border-cosmos-500 min-h-[300px]"
                  />
                </div>
                <div className="flex gap-4">
                  <button
                    onClick={handleParseResume}
                    disabled={parsing}
                    className="px-6 py-3 cosmos-button text-white rounded-xl font-semibold transition-all hover:scale-105 flex items-center gap-2 disabled:opacity-50"
                  >
                    {parsing ? 'Parsing...' : 'Parse Resume'}
                  </button>
                  <button
                    onClick={() => {
                      setShowUpload(false)
                      setResumeText('')
                    }}
                    className="px-6 py-3 glass-medium border border-white/20 text-gray-300 hover:text-white rounded-xl font-semibold transition-all hover:bg-white/10"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Resume Analysis Section */}
        {resume && (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-white">Resume Analysis</h3>
              </div>
              <button
                onClick={() => setShowUpload(true)}
                className="px-4 py-2 glass-medium border border-white/20 text-gray-300 hover:text-white rounded-xl hover:bg-white/10 transition-all text-sm"
              >
                Update Resume
              </button>
            </div>

            {/* Overall Score */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="glass-medium border-2 border-white/10 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-gray-300 font-medium">Overall Score</span>
                  <TrendingUp className="w-5 h-5 text-green-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold nebula-text">
                    {(resume.analysis?.overallScore * 100 || 0).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-4 w-full glass-light rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-2.5 rounded-full bg-gradient-to-r from-cosmos-500 to-nebula-500 transition-all duration-500"
                    style={{ width: `${(resume.analysis?.overallScore * 100 || 0)}%` }}
                  />
                </div>
              </div>
              <div className="glass-medium border-2 border-white/10 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-gray-300 font-medium">Completeness</span>
                  <CheckCircle className="w-5 h-5 text-blue-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold nebula-text">
                    {(resume.analysis?.completeness * 100 || 0).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-4 w-full glass-light rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-2.5 rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-500"
                    style={{ width: `${(resume.analysis?.completeness * 100 || 0)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Strengths & Weaknesses */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div>
                <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  Strengths
                </h4>
                <div className="space-y-2">
                  {(resume.analysis?.strengths || []).map((strength: string, idx: number) => (
                    <div key={idx} className="glass-medium border border-green-500/30 rounded-xl p-3">
                      <p className="text-gray-300 text-sm">{strength}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-yellow-400" />
                  Areas for Improvement
                </h4>
                <div className="space-y-2">
                  {(resume.analysis?.weaknesses || []).map((weakness: string, idx: number) => (
                    <div key={idx} className="glass-medium border border-yellow-500/30 rounded-xl p-3">
                      <p className="text-gray-300 text-sm">{weakness}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Suggestions */}
            {resume.analysis?.suggestions && resume.analysis.suggestions.length > 0 && (
              <div>
                <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-yellow-400" />
                  AI Suggestions
                </h4>
                <div className="space-y-2">
                  {resume.analysis.suggestions.map((suggestion: string, idx: number) => (
                    <div key={idx} className="glass-medium border border-cosmos-500/30 rounded-xl p-4">
                      <p className="text-gray-300">{suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top Matching Jobs */}
        {resume && topJobs.length > 0 && (
          <div className="cosmos-card p-8 rounded-3xl mb-10 fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center">
                <Target className="w-5 h-5 text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Top Matching Jobs</h3>
            </div>
            <div className="space-y-4">
              {topJobs.map((job: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6 hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h4 className="font-bold text-white text-xl mb-1">{job.jobTitle || 'Unknown Job'}</h4>
                      <p className="text-gray-300">{job.companyName || 'Unknown Company'}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold nebula-text mb-1">
                        {(job.matchScore * 100).toFixed(0)}%
                      </div>
                      <div className="text-xs text-gray-400">Match Score</div>
                    </div>
                  </div>
                  <div className="flex gap-4 mb-4">
                    <div className="glass-light px-3 py-1.5 rounded-lg">
                      <span className="text-xs text-gray-400">Skills: </span>
                      <span className="text-sm text-white font-semibold">{(job.breakdown?.skillMatch * 100 || 0).toFixed(0)}%</span>
                    </div>
                    <div className="glass-light px-3 py-1.5 rounded-lg">
                      <span className="text-xs text-gray-400">Experience: </span>
                      <span className="text-sm text-white font-semibold">{(job.breakdown?.experienceMatch * 100 || 0).toFixed(0)}%</span>
                    </div>
                    <div className="glass-light px-3 py-1.5 rounded-lg">
                      <span className="text-xs text-gray-400">Education: </span>
                      <span className="text-sm text-white font-semibold">{(job.breakdown?.educationMatch * 100 || 0).toFixed(0)}%</span>
                    </div>
                  </div>
                  {job.aiAnalysis && (
                    <div className="glass-light rounded-xl p-4 mb-4">
                      <p className="text-sm text-gray-300">{job.aiAnalysis.summary}</p>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleMatchJob(job.jobPostingId)}
                      className="px-5 py-2.5 cosmos-button text-white rounded-xl text-sm font-semibold transition-all hover:scale-105"
                    >
                      View Full Match Analysis
                    </button>
                    <Link
                      href={`/jobs/${job.jobPostingId}`}
                      className="px-5 py-2.5 glass-medium border border-white/20 text-gray-300 hover:text-white rounded-xl text-sm font-semibold transition-all hover:bg-white/10"
                    >
                      View Job Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Job Matches History */}
        {matches.length > 0 && (
          <div className="cosmos-card p-8 rounded-3xl fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Your Job Matches</h3>
            </div>
            <div className="space-y-4">
              {matches.map((match: any, idx: number) => (
                <div key={idx} className="glass-medium border-2 border-white/10 rounded-2xl p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-bold text-white text-lg mb-1">Job Match #{idx + 1}</h4>
                      <p className="text-gray-400 text-sm">Matched on {new Date(match.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold nebula-text">
                        {(match.matchScore * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>
                  {match.recommendations && match.recommendations.length > 0 && (
                    <div className="mt-4">
                      <h5 className="text-sm font-bold text-white mb-2">Recommendations:</h5>
                      <div className="space-y-2">
                        {match.recommendations.slice(0, 3).map((rec: any, recIdx: number) => (
                          <div key={recIdx} className="glass-light rounded-lg p-3">
                            <div className="flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                              <div className="flex-1">
                                <p className="text-sm text-gray-300">{rec.action}</p>
                                <p className="text-xs text-gray-400 mt-1">{rec.impact}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

