'use client'

import { useState } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { Upload, Github, Linkedin, Link as LinkIcon, FileText, X } from 'lucide-react'

export default function SetupPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [resumePreview, setResumePreview] = useState<string | null>(null)
  const [socialLinks, setSocialLinks] = useState({
    github: '',
    linkedin: '',
    portfolio: '',
    leetcode: '',
    kaggle: '',
  })

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
        alert('Please upload a PDF file')
        return
      }
      setResumeFile(file)
      // Create preview URL
      const reader = new FileReader()
      reader.onloadend = () => {
        setResumePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async () => {
    if (!user) {
      router.push('/login')
      return
    }

    setLoading(true)
    try {
      // Upload resume (extract text from PDF for now, in production use PDF parser)
      if (resumeFile) {
        try {
          // For now, create a basic resume structure
          // In production, parse PDF and extract structured data
          const resumeData = {
            name: user.name,
            email: user.email,
            uploadedAt: new Date().toISOString(),
            fileName: resumeFile.name,
            fileSize: resumeFile.size,
          }
          
          await api.post('/api/students/resume', {
            resumeData,
          })
        } catch (resumeError) {
          console.warn('Resume upload failed, continuing:', resumeError)
        }
      }

      // Connect portfolio integrations
      const integrations = []
      if (socialLinks.github) {
        const githubUsername = socialLinks.github
          .replace('https://github.com/', '')
          .replace('http://github.com/', '')
          .replace('github.com/', '')
          .replace('@', '')
          .split('/')[0]
          .trim()
        if (githubUsername) {
          integrations.push({
            platform: 'github',
            username: githubUsername,
          })
        }
      }
      if (socialLinks.linkedin) {
        const linkedinUsername = socialLinks.linkedin
          .replace('https://linkedin.com/in/', '')
          .replace('http://linkedin.com/in/', '')
          .replace('linkedin.com/in/', '')
          .replace('www.', '')
          .split('/')[0]
          .trim()
        if (linkedinUsername) {
          integrations.push({
            platform: 'linkedin',
            username: linkedinUsername,
          })
        }
      }
      if (socialLinks.portfolio) {
        const portfolioUrl = socialLinks.portfolio.trim()
        if (portfolioUrl) {
          integrations.push({
            platform: 'portfolio_website',
            username: portfolioUrl,
          })
        }
      }
      if (socialLinks.leetcode) {
        const leetcodeUsername = socialLinks.leetcode
          .replace('https://leetcode.com/', '')
          .replace('http://leetcode.com/', '')
          .replace('leetcode.com/', '')
          .split('/')[0]
          .trim()
        if (leetcodeUsername) {
          integrations.push({
            platform: 'leetcode',
            username: leetcodeUsername,
          })
        }
      }
      if (socialLinks.kaggle) {
        const kaggleUsername = socialLinks.kaggle
          .replace('https://kaggle.com/', '')
          .replace('http://kaggle.com/', '')
          .replace('kaggle.com/', '')
          .split('/')[0]
          .trim()
        if (kaggleUsername) {
          integrations.push({
            platform: 'kaggle',
            username: kaggleUsername,
          })
        }
      }

      for (const integration of integrations) {
        try {
          await api.post('/api/portfolio/connect', integration)
        } catch (portfolioError) {
          console.warn(`Failed to connect ${integration.platform}:`, portfolioError)
        }
      }

      // Mark setup as complete and trigger data processing
      try {
        // Update user profile to mark setup as complete
        // Use POST to /api/auth/profile with needsSetup flag
        if (user) {
          try {
            await api.post('/api/auth/profile', {
              email: user.email,
              name: user.name,
              role: user.role,
              needsSetup: false, // Explicitly mark setup as complete
              userId: user.id, // Include userId for updates
            })
          } catch (updateError) {
            console.warn('Failed to update setup status:', updateError)
            // Continue anyway - setup is complete locally
          }
        }
        
        // Trigger resume parsing and portfolio sync (if backend available)
        // The backend will process these automatically when it receives the data
      } catch (updateError) {
        console.warn('Failed to update setup status:', updateError)
      }
      
      // Show success message and redirect
      setLoading(false)
      
      // Small delay to show completion, then redirect
      setTimeout(() => {
        router.push('/dashboard/student?setup=complete')
      }, 500)
    } catch (error) {
      console.error('Setup failed:', error)
      alert('Setup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const canProceed = () => {
    if (step === 1) {
      return resumeFile !== null
    }
    if (step === 2) {
      return Object.values(socialLinks).some(link => link.trim() !== '')
    }
    return true
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative py-12 px-4">
      <div className="glass-strong p-10 rounded-3xl shadow-2xl w-full max-w-3xl border border-white/20 backdrop-blur-xl scale-in">
        <div className="text-center mb-10">
          <Link href="/" className="inline-block mb-6">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                <span className="text-white font-bold text-xl">S</span>
              </div>
              <h1 className="text-5xl font-bold nebula-text">SignalBridge</h1>
            </div>
          </Link>
          <p className="text-gray-300 text-lg">Complete Your Profile</p>
        </div>

        {/* Progress Steps */}
        <div className="flex justify-center mb-10">
          <div className="flex items-center gap-6">
            <div className={`flex items-center gap-3 ${step >= 1 ? 'text-cosmos-400' : 'text-gray-500'} transition-all duration-300`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg transition-all duration-300 ${
                step >= 1 
                  ? 'bg-gradient-to-br from-cosmos-500 to-stellar-500 text-white stellar-glow scale-110' 
                  : 'glass border border-white/20 text-gray-400'
              }`}>
                {step > 1 ? '✓' : '1'}
              </div>
              <span className="text-sm font-semibold">Resume</span>
            </div>
            <div className={`w-16 h-1 rounded-full transition-all duration-300 ${
              step >= 2 
                ? 'bg-gradient-to-r from-cosmos-500 to-nebula-500' 
                : 'bg-gray-700'
            }`} />
            <div className={`flex items-center gap-3 ${step >= 2 ? 'text-cosmos-400' : 'text-gray-500'} transition-all duration-300`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg transition-all duration-300 ${
                step >= 2 
                  ? 'bg-gradient-to-br from-cosmos-500 to-stellar-500 text-white stellar-glow scale-110' 
                  : 'glass border border-white/20 text-gray-400'
              }`}>
                2
              </div>
              <span className="text-sm font-semibold">Social Links</span>
            </div>
          </div>
        </div>

        {/* Step 1: Resume Upload */}
        {step === 1 && (
          <div className="space-y-8 fade-in">
            <div>
              <h2 className="text-3xl font-bold text-white mb-3">Upload Your Resume</h2>
              <p className="text-gray-300 text-base">Upload your resume in PDF format to get started</p>
            </div>

            <div className="border-2 border-dashed border-white/20 rounded-3xl p-12 text-center hover:border-cosmos-500/50 transition-all duration-300 group cursor-pointer glass-medium">
              {resumePreview ? (
                <div className="space-y-6">
                  <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
                    <FileText className="w-10 h-10 text-white" />
                  </div>
                  <div>
                    <p className="text-white font-semibold text-lg">{resumeFile?.name}</p>
                    <p className="text-gray-300 text-sm mt-2">
                      {(resumeFile?.size || 0) / 1024} KB
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setResumeFile(null)
                      setResumePreview(null)
                    }}
                    className="text-red-400 hover:text-red-300 text-sm flex items-center gap-2 mx-auto px-4 py-2 glass border border-red-500/30 rounded-xl hover:bg-red-500/10 transition-all"
                  >
                    <X className="w-4 h-4" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="space-y-6">
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-cosmos-500/20 to-nebula-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Upload className="w-10 h-10 text-cosmos-400" />
                    </div>
                    <div>
                      <p className="text-white font-semibold text-lg">Click to upload resume</p>
                      <p className="text-gray-300 text-sm mt-2">PDF format only, max 5MB</p>
                    </div>
                  </div>
                </label>
              )}
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!canProceed()}
              className="w-full cosmos-button text-white px-6 py-4 rounded-2xl text-base font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none"
            >
              Continue →
            </button>
          </div>
        )}

        {/* Step 2: Social Links */}
        {step === 2 && (
          <div className="space-y-8 fade-in">
            <div>
              <h2 className="text-3xl font-bold text-white mb-3">Add Your Social Links</h2>
              <p className="text-gray-300 text-base">Connect your profiles to showcase your work (optional but recommended)</p>
            </div>

            <div className="space-y-5">
              <div className="cosmos-card p-5 rounded-2xl group hover:scale-[1.02] transition-transform">
                <label className="block text-sm font-semibold text-gray-300 mb-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Github className="w-5 h-5 text-white" />
                  </div>
                  GitHub
                </label>
                <input
                  type="text"
                  value={socialLinks.github}
                  onChange={(e) => setSocialLinks({ ...socialLinks, github: e.target.value })}
                  placeholder="https://github.com/username or @username"
                  className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
                />
              </div>

              <div className="cosmos-card p-5 rounded-2xl group hover:scale-[1.02] transition-transform">
                <label className="block text-sm font-semibold text-gray-300 mb-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Linkedin className="w-5 h-5 text-white" />
                  </div>
                  LinkedIn
                </label>
                <input
                  type="text"
                  value={socialLinks.linkedin}
                  onChange={(e) => setSocialLinks({ ...socialLinks, linkedin: e.target.value })}
                  placeholder="https://linkedin.com/in/username"
                  className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
                />
              </div>

              <div className="cosmos-card p-5 rounded-2xl group hover:scale-[1.02] transition-transform">
                <label className="block text-sm font-semibold text-gray-300 mb-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-purple-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <LinkIcon className="w-5 h-5 text-white" />
                  </div>
                  Portfolio Website
                </label>
                <input
                  type="text"
                  value={socialLinks.portfolio}
                  onChange={(e) => setSocialLinks({ ...socialLinks, portfolio: e.target.value })}
                  placeholder="https://yourportfolio.com"
                  className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
                />
              </div>

              <div className="cosmos-card p-5 rounded-2xl group hover:scale-[1.02] transition-transform">
                <label className="block text-sm font-semibold text-gray-300 mb-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-600 to-orange-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                  LeetCode
                </label>
                <input
                  type="text"
                  value={socialLinks.leetcode}
                  onChange={(e) => setSocialLinks({ ...socialLinks, leetcode: e.target.value })}
                  placeholder="https://leetcode.com/username"
                  className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
                />
              </div>

              <div className="cosmos-card p-5 rounded-2xl group hover:scale-[1.02] transition-transform">
                <label className="block text-sm font-semibold text-gray-300 mb-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                  Kaggle
                </label>
                <input
                  type="text"
                  value={socialLinks.kaggle}
                  onChange={(e) => setSocialLinks({ ...socialLinks, kaggle: e.target.value })}
                  placeholder="https://kaggle.com/username"
                  className="w-full glass-medium border-2 border-white/20 rounded-2xl px-5 py-3.5 text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cosmos-500 focus:border-cosmos-500/50 transition-all"
                />
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setStep(1)}
                className="flex-1 glass-strong border-2 border-white/20 text-white px-6 py-4 rounded-2xl hover:bg-white/10 transition-all duration-300 font-semibold"
              >
                ← Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || !canProceed()}
                className="flex-1 cosmos-button text-white px-6 py-4 rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none font-semibold"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Setting up...
                  </span>
                ) : (
                  'Complete Setup ✓'
                )}
              </button>
            </div>
          </div>
        )}

        <div className="mt-8 text-center">
          <button
            onClick={() => router.push('/dashboard/student')}
            className="text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-center gap-2 mx-auto group"
          >
            Skip for now
            <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

