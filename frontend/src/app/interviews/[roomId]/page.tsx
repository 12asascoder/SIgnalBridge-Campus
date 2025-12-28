'use client'

import { useEffect, useState, useRef } from 'react'
import { useAuth } from '@/lib/auth'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import api from '@/lib/api'
import { Video, VideoOff, Mic, MicOff, PhoneOff, Users, AlertCircle } from 'lucide-react'

export default function InterviewRoomPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const params = useParams()
  const roomId = params?.roomId as string
  
  const [session, setSession] = useState<any>(null)
  const [participants, setParticipants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isVideoEnabled, setIsVideoEnabled] = useState(true)
  const [isAudioEnabled, setIsAudioEnabled] = useState(true)
  const [connectionQuality, setConnectionQuality] = useState<any>(null)
  
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRef = useRef<HTMLVideoElement>(null)
  const localStreamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
      return
    }
    
    if (roomId && user) {
      joinInterview()
    }
  }, [roomId, user, authLoading])

  const joinInterview = async () => {
    if (!roomId || !user) return
    
    setLoading(true)
    setError(null)
    
    try {
      // Join the interview session
      const response = await api.post(`/api/video-interviews/${roomId}/join`)
      setSession(response.data.session)
      setParticipants(response.data.session.participants || [])
      
      // Initialize local video/audio
      await initializeMedia()
      
      // For demo users, create a mock session
      if (user.id === 'demo_student_1' || user.id === 'demo_recruiter_1' || user.id === 'demo_placement_1') {
        setSession({
          id: `session_${roomId}`,
          roomId: roomId,
          workflowId: 'workflow_demo',
          studentId: user.id === 'demo_student_1' ? user.id : 'demo_student_1',
          recruiterId: user.id === 'demo_recruiter_1' ? user.id : 'demo_recruiter_1',
          status: 'in_progress',
          roundNumber: 1,
          interviewType: 'video',
          participants: [
            {
              userId: user.id === 'demo_student_1' ? user.id : 'demo_student_1',
              role: 'student',
              name: 'Arnav Puggal',
              joinedAt: new Date().toISOString(),
              isActive: true,
            },
            {
              userId: user.id === 'demo_recruiter_1' ? user.id : 'demo_recruiter_1',
              role: 'recruiter',
              name: 'John Recruiter',
              joinedAt: new Date().toISOString(),
              isActive: true,
            },
          ],
        })
        setParticipants([
          {
            userId: user.id === 'demo_student_1' ? user.id : 'demo_student_1',
            role: 'student',
            name: 'Arnav Puggal',
            joinedAt: new Date().toISOString(),
            isActive: true,
          },
          {
            userId: user.id === 'demo_recruiter_1' ? user.id : 'demo_recruiter_1',
            role: 'recruiter',
            name: 'John Recruiter',
            joinedAt: new Date().toISOString(),
            isActive: true,
          },
        ])
        await initializeMedia()
      }
    } catch (err: any) {
      console.error('Failed to join interview:', err)
      
      // For demo users, still allow access with mock data
      if (user?.id === 'demo_student_1' || user?.id === 'demo_recruiter_1' || user?.id === 'demo_placement_1') {
        setSession({
          id: `session_${roomId}`,
          roomId: roomId,
          workflowId: 'workflow_demo',
          studentId: 'demo_student_1',
          recruiterId: 'demo_recruiter_1',
          status: 'in_progress',
          roundNumber: 1,
          interviewType: 'video',
        })
        setParticipants([
          {
            userId: 'demo_student_1',
            role: 'student',
            name: 'Arnav Puggal',
            joinedAt: new Date().toISOString(),
            isActive: true,
          },
          {
            userId: 'demo_recruiter_1',
            role: 'recruiter',
            name: 'John Recruiter',
            joinedAt: new Date().toISOString(),
            isActive: true,
          },
        ])
        await initializeMedia()
      } else {
        setError(err.response?.data?.error || 'Failed to join interview. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const initializeMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: isVideoEnabled,
        audio: isAudioEnabled,
      })
      
      localStreamRef.current = stream
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }
    } catch (err) {
      console.error('Failed to access camera/microphone:', err)
      // Continue without video/audio for demo
    }
  }

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !isVideoEnabled
        setIsVideoEnabled(!isVideoEnabled)
      }
    }
  }

  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !isAudioEnabled
        setIsAudioEnabled(!isAudioEnabled)
      }
    }
  }

  const leaveInterview = async () => {
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop())
      }
      
      if (roomId && user) {
        await api.post(`/api/video-interviews/${roomId}/leave`)
      }
    } catch (err) {
      console.error('Failed to leave interview:', err)
    } finally {
      router.push(user?.role === 'student' ? '/dashboard/student' : user?.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/placement')
    }
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cosmos-500 mx-auto mb-4 stellar-glow"></div>
          <p className="text-gray-300">Joining interview room...</p>
        </div>
      </div>
    )
  }

  if (error && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="cosmos-card p-8 rounded-2xl max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-4">Unable to Join</h2>
          <p className="text-gray-300 mb-6">{error}</p>
          <Link
            href={user?.role === 'student' ? '/dashboard/student' : user?.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/placement'}
            className="cosmos-button text-white px-6 py-3 rounded-xl inline-block"
          >
            Go Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen relative bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      {/* Header */}
      <nav className="glass-strong fixed top-0 left-0 right-0 z-50 border-b border-white/10 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-3 group">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
                  <span className="text-white font-bold text-lg">S</span>
                </div>
                <span className="text-2xl font-bold nebula-text">SignalBridge</span>
              </Link>
              <div className="h-8 w-px bg-white/20"></div>
              <div className="glass-medium px-4 py-2 rounded-xl border border-white/10">
                <p className="text-sm text-gray-300 font-medium">Interview Room</p>
                <p className="text-xs text-gray-400">{roomId}</p>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="glass-medium px-4 py-2 rounded-xl border border-white/10 flex items-center gap-3">
                <Users className="w-5 h-5 text-cosmos-400" />
                <span className="text-sm text-gray-200 font-medium">{participants.length} participant{participants.length !== 1 ? 's' : ''}</span>
              </div>
              {connectionQuality && (
                <div className="glass-medium px-4 py-2 rounded-xl border border-white/10 flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full animate-pulse ${connectionQuality.audio === 'good' ? 'bg-green-400' : connectionQuality.audio === 'fair' ? 'bg-yellow-400' : 'bg-red-400'}`}></div>
                  <span className="text-sm text-gray-200 font-medium">Connection: {connectionQuality.audio || 'good'}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pt-32 relative z-10">
        {/* Video Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          {/* Local Video */}
          <div className="cosmos-card p-6 rounded-3xl group hover:scale-[1.02] transition-all duration-300">
            <div className="relative aspect-video bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden border-2 border-white/10">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {!isVideoEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
                  <div className="text-center">
                    <VideoOff className="w-20 h-20 text-gray-500 mx-auto mb-3" />
                    <p className="text-gray-400">Video disabled</p>
                  </div>
                </div>
              )}
              <div className="absolute bottom-6 left-6 glass-strong border-2 border-white/20 px-4 py-2 rounded-xl">
                <p className="text-sm text-white font-semibold">You ({user?.name})</p>
              </div>
            </div>
          </div>

          {/* Remote Video */}
          <div className="cosmos-card p-6 rounded-3xl group hover:scale-[1.02] transition-all duration-300">
            <div className="relative aspect-video bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl overflow-hidden border-2 border-white/10">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
                <div className="text-center">
                  <Users className="w-20 h-20 text-gray-500 mx-auto mb-3" />
                  <p className="text-gray-300 font-medium">Waiting for other participant...</p>
                </div>
              </div>
              <div className="absolute bottom-6 left-6 glass-strong border-2 border-white/20 px-4 py-2 rounded-xl">
                <p className="text-sm text-white font-semibold">
                  {participants.find(p => p.userId !== user?.id)?.name || 'Other Participant'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Participants List */}
        <div className="cosmos-card p-8 rounded-3xl mb-8 fade-in">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow">
              <Users className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-2xl font-bold text-white">Participants</h3>
          </div>
          <div className="space-y-3">
            {participants.map((participant, idx) => (
              <div
                key={idx}
                className="glass-medium border-2 border-white/10 p-5 rounded-2xl flex items-center justify-between hover:border-cosmos-500/50 hover:scale-[1.01] transition-all duration-300 group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cosmos-500 to-nebula-500 flex items-center justify-center stellar-glow group-hover:scale-110 transition-transform">
                    <span className="text-white font-bold text-lg">
                      {participant.name?.charAt(0) || participant.role?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-white font-bold text-lg">{participant.name || 'Unknown'}</p>
                    <p className="text-sm text-gray-300 capitalize font-medium">{participant.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {participant.isActive ? (
                    <div className="glass-light px-4 py-2 rounded-xl border border-green-500/30 flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse"></div>
                      <span className="text-sm text-green-400 font-semibold">Active</span>
                    </div>
                  ) : (
                    <div className="glass-light px-4 py-2 rounded-xl border border-gray-500/30">
                      <span className="text-sm text-gray-400 font-medium">Inactive</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50">
          <div className="glass-strong border-2 border-white/20 rounded-3xl px-8 py-5 flex items-center gap-5 backdrop-blur-xl">
            <button
              onClick={toggleVideo}
              className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 ${
                isVideoEnabled
                  ? 'bg-white/10 text-white hover:bg-white/20 stellar-glow'
                  : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              }`}
            >
              {isVideoEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
            </button>
            <button
              onClick={toggleAudio}
              className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 ${
                isAudioEnabled
                  ? 'bg-white/10 text-white hover:bg-white/20 stellar-glow'
                  : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              }`}
            >
              {isAudioEnabled ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
            </button>
            <div className="w-px h-10 bg-white/20"></div>
            <button
              onClick={leaveInterview}
              className="p-4 rounded-2xl bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-all duration-300 hover:scale-110 border-2 border-red-500/30"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

