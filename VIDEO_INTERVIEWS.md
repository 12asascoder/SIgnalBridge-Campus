# In-Platform Video Interview System

## ✅ Feature Implemented

### Overview
Complete in-platform video interview system with multi-participant support. Interviews can be conducted directly from the platform, and multiple participants (recruiters, placement cell coordinators) can join ongoing interviews.

## 🎯 Key Features

### 1. **In-Platform Interviews**
- Interviews conducted directly on the platform (no external links)
- WebRTC-based video/audio communication
- Support for multiple interview types: video, audio, technical, HR, panel

### 2. **Multi-Participant Support**
- **Student**: Primary participant
- **Recruiter**: Can create and join interviews
- **Placement Cell Coordinator**: Can join ANY ongoing interview as observer
- Multiple recruiters can join the same interview

### 3. **Interview Session Management**
- Create interview sessions linked to hiring workflows
- Unique room IDs for each interview
- Real-time participant tracking
- Session status: scheduled → waiting → in_progress → completed

### 4. **Dynamic Joining**
- Recruiters can join any interview they created
- Placement cell coordinators can join any interview in their university
- Real-time participant list updates
- Connection quality monitoring

## 📊 Database Schema

### `interview_sessions` Table
- `id`: Session ID
- `room_id`: Unique room identifier
- `workflow_id`: Linked hiring workflow
- `student_id`: Student being interviewed
- `recruiter_id`: Primary recruiter
- `round_number`: Interview round
- `status`: scheduled | waiting | in_progress | completed | cancelled | abandoned
- `participants`: JSON array of participants with join/leave times
- `webrtc_config`: WebRTC configuration (STUN/TURN servers)

### `interview_participants` Table
- `id`: Participant record ID
- `session_id`: Linked interview session
- `user_id`: User ID
- `role`: student | recruiter | placement_cell | observer
- `joined_at`: When user joined
- `left_at`: When user left
- `is_active`: Current active status
- `connection_quality`: Audio/video quality metrics

## 🔌 API Endpoints

### Create Interview Session
```
POST /api/video-interviews
Body: {
  workflowId: string,
  interviewScheduleId?: string,
  studentId: string,
  roundNumber?: number,
  interviewType?: 'video' | 'audio' | 'technical' | 'hr' | 'panel'
}
Role: recruiter
```

### Join Interview Session
```
POST /api/video-interviews/:roomId/join
Role: student | recruiter | placement_cell
Returns: {
  session: InterviewSession,
  token: string, // WebRTC access token
  webrtcConfig: { stunServers, turnServers }
}
```

### Leave Interview Session
```
POST /api/video-interviews/:roomId/leave
Role: student | recruiter | placement_cell
```

### Get Active Interviews
```
GET /api/video-interviews/active
Returns: { sessions: InterviewSession[] }
Role: student | recruiter | placement_cell
```

### Get Interview Details
```
GET /api/video-interviews/:roomId
Returns: { session: InterviewSession }
Role: student | recruiter | placement_cell
```

### Get Session Participants
```
GET /api/video-interviews/:roomId/participants
Returns: { participants: Participant[] }
Role: student | recruiter | placement_cell
```

### Update Connection Quality
```
POST /api/video-interviews/:roomId/quality
Body: { audio?: string, video?: string, latency?: number }
Role: student | recruiter | placement_cell
```

## 🔐 Authorization Rules

1. **Recruiters**: Can create interviews and join interviews they created
2. **Students**: Can join interviews where they are the student participant
3. **Placement Cell**: Can join ANY interview (observer mode)
4. **Session Access**: All participants can view session details and participant list

## 🎥 WebRTC Configuration

Default STUN servers (Google):
- `stun:stun.l.google.com:19302`
- `stun:stun1.l.google.com:19302`

TURN servers can be added in production for better connectivity behind firewalls.

## 📱 Frontend Integration (Next Steps)

To complete the frontend integration, you'll need:

1. **WebRTC Client Library**: Use libraries like:
   - `simple-peer` (simpler)
   - `peerjs` (with signaling server)
   - `socket.io` + WebRTC (full control)

2. **Video Component**: Create a React component for:
   - Video/audio stream display
   - Participant grid view
   - Connection quality indicators
   - Join/leave controls

3. **Interview Room Page**: 
   - `/dashboard/interviews/:roomId`
   - Real-time participant list
   - Video grid layout
   - Chat (optional)

## 🚀 Usage Flow

1. **Recruiter creates interview**:
   - POST `/api/video-interviews` with workflowId and studentId
   - Receives `roomId` and session details

2. **Participants join**:
   - POST `/api/video-interviews/:roomId/join`
   - Receive WebRTC token and config
   - Initialize WebRTC connection

3. **Interview in progress**:
   - Participants can see each other
   - Connection quality is monitored
   - Placement cell can join as observer

4. **Interview ends**:
   - Participants leave (POST `/api/video-interviews/:roomId/leave`)
   - Session auto-completes when all leave
   - Duration is calculated and stored

## ✨ Special Features

- **Placement Cell Oversight**: Placement cell coordinators can monitor any interview in real-time
- **Multiple Recruiters**: Panel interviews with multiple recruiters
- **Connection Monitoring**: Real-time quality metrics
- **Session Recording**: Infrastructure ready (recording_url field)
- **Round Tracking**: Support for multiple interview rounds

## 📝 Notes

- WebRTC signaling is simplified in this implementation
- For production, consider using a signaling server (Socket.io, WebSocket)
- Recording requires additional infrastructure (media server)
- TURN servers needed for users behind strict firewalls

