/**
 * Video Interview Service
 * In-platform video interviews with multi-participant support
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';

// Simple UUID-like generator
function generateRoomId(): string {
  return `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${Math.random().toString(36).substr(2, 9)}`;
}

export interface InterviewSession {
  id: string;
  roomId: string;
  workflowId: string;
  interviewScheduleId?: string;
  studentId: string;
  recruiterId: string;
  roundNumber: number;
  interviewType: 'video' | 'audio' | 'technical' | 'hr' | 'panel';
  status: 'scheduled' | 'waiting' | 'in_progress' | 'completed' | 'cancelled' | 'abandoned';
  startedAt?: Date;
  endedAt?: Date;
  durationMinutes?: number;
  recordingUrl?: string;
  participants: Array<{
    userId: string;
    role: 'student' | 'recruiter' | 'placement_cell' | 'observer';
    joinedAt?: Date;
    leftAt?: Date;
    isActive: boolean;
  }>;
  webrtcConfig?: {
    stunServers?: string[];
    turnServers?: Array<{ urls: string; username?: string; credential?: string }>;
  };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create interview session
 */
export async function createInterviewSession(
  session: Omit<InterviewSession, 'id' | 'roomId' | 'createdAt' | 'updatedAt' | 'status' | 'participants'>
): Promise<InterviewSession> {
  try {
    const pool = getPool();
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const roomId = generateRoomId();
    
    // Initialize participants
    const participants = [
      {
        userId: session.studentId,
        role: 'student' as const,
        isActive: false,
      },
      {
        userId: session.recruiterId,
        role: 'recruiter' as const,
        isActive: false,
      },
    ];

    const result = await pool.query(`
      INSERT INTO interview_sessions (
        id, room_id, workflow_id, interview_schedule_id, student_id, recruiter_id,
        round_number, interview_type, status, participants, webrtc_config, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled', $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      sessionId,
      roomId,
      session.workflowId,
      session.interviewScheduleId || null,
      session.studentId,
      session.recruiterId,
      session.roundNumber || 1,
      session.interviewType || 'video',
      JSON.stringify(participants),
      session.webrtcConfig ? JSON.stringify(session.webrtcConfig) : null,
    ]);

    // Create participant records
    for (const participant of participants) {
      await pool.query(`
        INSERT INTO interview_participants (id, session_id, user_id, role, is_active, created_at)
        VALUES ($1, $2, $3, $4, false, CURRENT_TIMESTAMP)
      `, [
        `participant_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sessionId,
        participant.userId,
        participant.role,
      ]);
    }

    return mapSessionRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to create interview session:', error);
    throw error;
  }
}

/**
 * Join interview session
 */
export async function joinInterviewSession(
  roomId: string,
  userId: string,
  userRole: 'student' | 'recruiter' | 'placement_cell'
): Promise<{
  session: InterviewSession;
  token: string; // WebRTC token or access token
  webrtcConfig: any;
}> {
  try {
    const pool = getPool();
    
    // Get session
    const sessionResult = await pool.query(`
      SELECT * FROM interview_sessions WHERE room_id = $1
    `, [roomId]);

    if (sessionResult.rows.length === 0) {
      throw new Error('Interview session not found');
    }

    const session = mapSessionRow(sessionResult.rows[0]);

    // Check if user is authorized to join
    const isAuthorized = 
      session.studentId === userId ||
      session.recruiterId === userId ||
      userRole === 'placement_cell'; // Placement cell can join any interview

    if (!isAuthorized) {
      throw new Error('Not authorized to join this interview');
    }

    // Update participant status
    const participantResult = await pool.query(`
      UPDATE interview_participants
      SET 
        joined_at = CURRENT_TIMESTAMP,
        is_active = true,
        left_at = NULL
      WHERE session_id = $1 AND user_id = $2
      RETURNING *
    `, [session.id, userId]);

    // If participant doesn't exist, create it (for placement cell observers)
    if (participantResult.rows.length === 0 && userRole === 'placement_cell') {
      await pool.query(`
        INSERT INTO interview_participants (id, session_id, user_id, role, joined_at, is_active, created_at)
        VALUES ($1, $2, $3, 'placement_cell', CURRENT_TIMESTAMP, true, CURRENT_TIMESTAMP)
      `, [
        `participant_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        session.id,
        userId,
      ]);
    }

    // Update session participants array
    const updatedParticipants = session.participants.map(p => 
      p.userId === userId 
        ? { ...p, joinedAt: new Date(), isActive: true }
        : p
    );

    // Add placement cell if joining
    if (userRole === 'placement_cell' && !updatedParticipants.find(p => p.userId === userId)) {
      updatedParticipants.push({
        userId,
        role: 'placement_cell',
        joinedAt: new Date(),
        isActive: true,
      });
    }

    // Update session status if starting
    let newStatus = session.status;
    if (session.status === 'scheduled' || session.status === 'waiting') {
      newStatus = 'in_progress';
      await pool.query(`
        UPDATE interview_sessions
        SET 
          status = 'in_progress',
          started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
          participants = $1,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify(updatedParticipants), session.id]);
    } else {
      await pool.query(`
        UPDATE interview_sessions
        SET 
          participants = $1,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify(updatedParticipants), session.id]);
    }

    // Generate WebRTC token (simplified - in production, use proper signaling server)
    const token = `token_${roomId}_${userId}_${Date.now()}`;

    // Get WebRTC config
    const webrtcConfig = session.webrtcConfig || {
      stunServers: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
      ],
      turnServers: [], // Add TURN servers in production
    };

    // Get updated session
    const updatedSessionResult = await pool.query(`
      SELECT * FROM interview_sessions WHERE id = $1
    `, [session.id]);

    return {
      session: mapSessionRow(updatedSessionResult.rows[0]),
      token,
      webrtcConfig,
    };
  } catch (error) {
    console.error('Failed to join interview session:', error);
    throw error;
  }
}

/**
 * Leave interview session
 */
export async function leaveInterviewSession(
  roomId: string,
  userId: string
): Promise<void> {
  try {
    const pool = getPool();
    
    // Get session
    const sessionResult = await pool.query(`
      SELECT * FROM interview_sessions WHERE room_id = $1
    `, [roomId]);

    if (sessionResult.rows.length === 0) {
      throw new Error('Interview session not found');
    }

    const session = mapSessionRow(sessionResult.rows[0]);

    // Update participant
    await pool.query(`
      UPDATE interview_participants
      SET 
        left_at = CURRENT_TIMESTAMP,
        is_active = false
      WHERE session_id = $1 AND user_id = $2
    `, [session.id, userId]);

    // Update session participants
    const updatedParticipants = session.participants.map(p => 
      p.userId === userId 
        ? { ...p, leftAt: new Date(), isActive: false }
        : p
    );

    // Check if all participants left
    const activeParticipants = updatedParticipants.filter(p => p.isActive);
    
    if (activeParticipants.length === 0 && session.status === 'in_progress') {
      // End session
      const duration = session.startedAt 
        ? Math.floor((new Date().getTime() - new Date(session.startedAt).getTime()) / 60000)
        : 0;

      await pool.query(`
        UPDATE interview_sessions
        SET 
          status = 'completed',
          ended_at = CURRENT_TIMESTAMP,
          duration_minutes = $1,
          participants = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $3
      `, [duration, JSON.stringify(updatedParticipants), session.id]);
    } else {
      await pool.query(`
        UPDATE interview_sessions
        SET 
          participants = $1,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify(updatedParticipants), session.id]);
    }
  } catch (error) {
    console.error('Failed to leave interview session:', error);
    throw error;
  }
}

/**
 * Get active interview sessions for a user
 */
export async function getActiveInterviewSessions(
  userId: string
): Promise<InterviewSession[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT DISTINCT s.*
      FROM interview_sessions s
      JOIN interview_participants p ON s.id = p.session_id
      WHERE p.user_id = $1 
        AND s.status IN ('scheduled', 'waiting', 'in_progress')
        AND p.is_active = true
      ORDER BY s.created_at DESC
    `, [userId]);

    return result.rows.map(mapSessionRow);
  } catch (error) {
    console.error('Failed to get active interview sessions:', error);
    return [];
  }
}

/**
 * Get interview session by room ID
 */
export async function getInterviewSession(roomId: string): Promise<InterviewSession | null> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM interview_sessions WHERE room_id = $1
    `, [roomId]);

    if (result.rows.length === 0) {
      return null;
    }

    return mapSessionRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to get interview session:', error);
    return null;
  }
}

/**
 * Get all participants in a session
 */
export async function getSessionParticipants(roomId: string): Promise<any[]> {
  try {
    const pool = getPool();
    
    const sessionResult = await pool.query(`
      SELECT id FROM interview_sessions WHERE room_id = $1
    `, [roomId]);

    if (sessionResult.rows.length === 0) {
      return [];
    }

    const sessionId = sessionResult.rows[0].id;

    const result = await pool.query(`
      SELECT 
        p.*,
        u.name,
        u.email,
        u.role as user_role
      FROM interview_participants p
      JOIN users u ON p.user_id = u.id
      WHERE p.session_id = $1 AND p.is_active = true
      ORDER BY p.joined_at ASC
    `, [sessionId]);

    return result.rows.map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      email: row.email,
      role: row.role,
      userRole: row.user_role,
      joinedAt: row.joined_at,
      leftAt: row.left_at,
      isActive: row.is_active,
      connectionQuality: row.connection_quality,
    }));
  } catch (error) {
    console.error('Failed to get session participants:', error);
    return [];
  }
}

/**
 * Update participant connection quality
 */
export async function updateConnectionQuality(
  roomId: string,
  userId: string,
  quality: { audio?: string; video?: string; latency?: number }
): Promise<void> {
  try {
    const pool = getPool();
    
    const sessionResult = await pool.query(`
      SELECT id FROM interview_sessions WHERE room_id = $1
    `, [roomId]);

    if (sessionResult.rows.length === 0) {
      return;
    }

    const sessionId = sessionResult.rows[0].id;

    await pool.query(`
      UPDATE interview_participants
      SET connection_quality = $1
      WHERE session_id = $2 AND user_id = $3
    `, [JSON.stringify(quality), sessionId, userId]);
  } catch (error) {
    console.error('Failed to update connection quality:', error);
  }
}

function mapSessionRow(row: any): InterviewSession {
  return {
    id: row.id,
    roomId: row.room_id,
    workflowId: row.workflow_id,
    interviewScheduleId: row.interview_schedule_id,
    studentId: row.student_id,
    recruiterId: row.recruiter_id,
    roundNumber: row.round_number || 1,
    interviewType: row.interview_type || 'video',
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMinutes: row.duration_minutes,
    recordingUrl: row.recording_url,
    participants: row.participants
      ? (typeof row.participants === 'string' ? JSON.parse(row.participants) : row.participants)
      : [],
    webrtcConfig: row.webrtc_config
      ? (typeof row.webrtc_config === 'string' ? JSON.parse(row.webrtc_config) : row.webrtc_config)
      : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

