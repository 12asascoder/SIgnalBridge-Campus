/**
 * Workflow Automation Service
 * Interview scheduling, notifications, bulk operations
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';

export interface InterviewSchedule {
  id: string;
  workflowId: string;
  interviewType: 'phone' | 'video' | 'onsite' | 'technical' | 'hr';
  scheduledAt: Date;
  durationMinutes: number;
  interviewerId: string;
  meetingLink?: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'rescheduled';
  reminderSent: boolean;
  createdAt: Date;
}

export interface Notification {
  id: string;
  userId: string;
  notificationType: string;
  title: string;
  message: string;
  actionUrl?: string;
  read: boolean;
  sentVia: string[];
  createdAt: Date;
}

/**
 * Schedule interview
 */
export async function scheduleInterview(
  schedule: Omit<InterviewSchedule, 'id' | 'createdAt' | 'reminderSent' | 'status'>
): Promise<InterviewSchedule> {
  try {
    const pool = getPool();
    const scheduleId = `interview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO interview_schedules (
        id, workflow_id, interview_type, scheduled_at, duration_minutes,
        interviewer_id, meeting_link, status, reminder_sent, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', false, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      scheduleId,
      schedule.workflowId,
      schedule.interviewType,
      schedule.scheduledAt,
      schedule.durationMinutes || 60,
      schedule.interviewerId,
      schedule.meetingLink || null,
    ]);

    // Update workflow status
    await pool.query(`
      UPDATE hiring_workflows
      SET status = 'interview_scheduled', current_stage = 'interview', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [schedule.workflowId]);

    // Send notification
    const workflowResult = await pool.query(`
      SELECT student_id FROM hiring_workflows WHERE id = $1
    `, [schedule.workflowId]);

    if (workflowResult.rows.length > 0) {
      await sendNotification({
        userId: workflowResult.rows[0].student_id,
        notificationType: 'interview_scheduled',
        title: 'Interview Scheduled',
        message: `Your ${schedule.interviewType} interview has been scheduled for ${new Date(schedule.scheduledAt).toLocaleString()}`,
        actionUrl: `/dashboard/student/interviews`,
      });
    }

    return mapScheduleRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to schedule interview:', error);
    throw error;
  }
}

/**
 * Send notification
 */
export async function sendNotification(
  notification: Omit<Notification, 'id' | 'createdAt' | 'read'>
): Promise<Notification> {
  try {
    const pool = getPool();
    const notificationId = `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO notifications (
        id, user_id, notification_type, title, message, action_url, sent_via, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      notificationId,
      notification.userId,
      notification.notificationType,
      notification.title,
      notification.message,
      notification.actionUrl || null,
      notification.sentVia || ['in_app'],
    ]);

    // In production, also send email/SMS based on sentVia
    // For now, just store in database

    return mapNotificationRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to send notification:', error);
    throw error;
  }
}

/**
 * Get notifications for a user
 */
export async function getUserNotifications(
  userId: string,
  unreadOnly: boolean = false,
  limit: number = 50
): Promise<Notification[]> {
  try {
    const pool = getPool();
    
    let query = 'SELECT * FROM notifications WHERE user_id = $1';
    const params: any[] = [userId];
    let paramIndex = 2;

    if (unreadOnly) {
      query += ` AND read = false`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex++}`;
    params.push(limit);

    const result = await pool.query(query, params);
    return result.rows.map(mapNotificationRow);
  } catch (error) {
    console.error('Failed to get notifications:', error);
    return [];
  }
}

/**
 * Mark notification as read
 */
export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    const pool = getPool();
    
    await pool.query(`
      UPDATE notifications SET read = true WHERE id = $1
    `, [notificationId]);
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
  }
}

/**
 * Bulk schedule interviews
 */
export async function bulkScheduleInterviews(
  schedules: Array<Omit<InterviewSchedule, 'id' | 'createdAt' | 'reminderSent' | 'status'>>
): Promise<InterviewSchedule[]> {
  const results: InterviewSchedule[] = [];
  
  for (const schedule of schedules) {
    try {
      const result = await scheduleInterview(schedule);
      results.push(result);
    } catch (error) {
      console.error('Failed to schedule interview in bulk:', error);
    }
  }

  return results;
}

/**
 * Generate bulk offer letters
 */
export async function generateBulkOfferLetters(
  workflowIds: string[],
  offerTemplate: {
    position: string;
    salary: number;
    location: string;
    startDate: Date;
    benefits: string[];
    expiresAt: Date;
  }
): Promise<any[]> {
  const results: any[] = [];
  
  for (const workflowId of workflowIds) {
    try {
      const { extendOffer } = await import('./hiringWorkflow.js');
      const workflow = await extendOffer(workflowId, offerTemplate);
      results.push(workflow);
    } catch (error) {
      console.error('Failed to generate offer letter:', error);
    }
  }

  return results;
}

function mapScheduleRow(row: any): InterviewSchedule {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    interviewType: row.interview_type,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes || 60,
    interviewerId: row.interviewer_id,
    meetingLink: row.meeting_link,
    status: row.status,
    reminderSent: row.reminder_sent,
    createdAt: row.created_at,
  };
}

function mapNotificationRow(row: any): Notification {
  return {
    id: row.id,
    userId: row.user_id,
    notificationType: row.notification_type,
    title: row.title,
    message: row.message,
    actionUrl: row.action_url,
    read: row.read,
    sentVia: row.sent_via || ['in_app'],
    createdAt: row.created_at,
  };
}

