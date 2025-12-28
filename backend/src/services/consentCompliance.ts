/**
 * Consent & Compliance Service
 * RBAC, audit trails, consent-based visibility
 */

import { getPool } from '../config/database.js';
import type { ConsentRecord, AuditLog } from '../../../shared/types/governance.js';

/**
 * Grant consent
 */
export async function grantConsent(
  consent: Omit<ConsentRecord, 'id' | 'grantedAt' | 'revokedAt'>
): Promise<ConsentRecord> {
  try {
    const pool = getPool();
    const consentId = `consent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO consent_records (
        id, student_id, consent_type, granted_to, granted_to_type, is_active, granted_at
      )
      VALUES ($1, $2, $3, $4, $5, true, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      consentId,
      consent.studentId,
      consent.consentType,
      consent.grantedTo || null,
      consent.grantedToType || null,
    ]);

    // Log audit
    await logAudit({
      userId: consent.studentId,
      actionType: 'consent_granted',
      resourceType: 'consent',
      resourceId: consentId,
      changes: { consentType: consent.consentType, grantedTo: consent.grantedTo },
    });

    return mapConsentRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to grant consent:', error);
    throw error;
  }
}

/**
 * Revoke consent
 */
export async function revokeConsent(consentId: string, studentId: string): Promise<ConsentRecord> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      UPDATE consent_records
      SET is_active = false, revoked_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND student_id = $2
      RETURNING *
    `, [consentId, studentId]);

    if (result.rows.length === 0) {
      throw new Error('Consent not found');
    }

    // Log audit
    await logAudit({
      userId: studentId,
      actionType: 'consent_revoked',
      resourceType: 'consent',
      resourceId: consentId,
    });

    return mapConsentRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to revoke consent:', error);
    throw error;
  }
}

/**
 * Check if consent is granted
 */
export async function hasConsent(
  studentId: string,
  consentType: ConsentRecord['consentType'],
  grantedTo?: string
): Promise<boolean> {
  try {
    const pool = getPool();
    
    let query = `
      SELECT COUNT(*) as count FROM consent_records
      WHERE student_id = $1 AND consent_type = $2 AND is_active = true
    `;
    const params: any[] = [studentId, consentType];

    if (grantedTo) {
      query += ` AND (granted_to = $3 OR granted_to IS NULL)`;
      params.push(grantedTo);
    }

    const result = await pool.query(query, params);
    return parseInt(result.rows[0].count) > 0;
  } catch (error) {
    console.error('Failed to check consent:', error);
    return false;
  }
}

/**
 * Get active consents for a student
 */
export async function getStudentConsents(studentId: string): Promise<ConsentRecord[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM consent_records
      WHERE student_id = $1
      ORDER BY granted_at DESC
    `, [studentId]);

    return result.rows.map(mapConsentRow);
  } catch (error) {
    console.error('Failed to get student consents:', error);
    return [];
  }
}

/**
 * Log audit event
 */
export async function logAudit(
  log: Omit<AuditLog, 'id' | 'createdAt'>
): Promise<AuditLog> {
  try {
    const pool = getPool();
    const logId = `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO audit_logs (
        id, user_id, action_type, resource_type, resource_id,
        changes, ip_address, user_agent, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      logId,
      log.userId,
      log.actionType,
      log.resourceType || null,
      log.resourceId || null,
      log.changes ? JSON.stringify(log.changes) : null,
      log.ipAddress || null,
      log.userAgent || null,
    ]);

    return mapAuditRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to log audit:', error);
    throw error;
  }
}

/**
 * Get audit logs
 */
export async function getAuditLogs(
  userId?: string,
  resourceType?: string,
  limit: number = 100
): Promise<AuditLog[]> {
  try {
    const pool = getPool();
    
    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (userId) {
      query += ` AND user_id = $${paramIndex++}`;
      params.push(userId);
    }

    if (resourceType) {
      query += ` AND resource_type = $${paramIndex++}`;
      params.push(resourceType);
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex++}`;
    params.push(limit);

    const result = await pool.query(query, params);
    return result.rows.map(mapAuditRow);
  } catch (error) {
    console.error('Failed to get audit logs:', error);
    return [];
  }
}

/**
 * Map database row to ConsentRecord
 */
function mapConsentRow(row: any): ConsentRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    consentType: row.consent_type,
    grantedTo: row.granted_to,
    grantedToType: row.granted_to_type,
    isActive: row.is_active,
    grantedAt: row.granted_at,
    revokedAt: row.revoked_at,
  };
}

/**
 * Map database row to AuditLog
 */
function mapAuditRow(row: any): AuditLog {
  return {
    id: row.id,
    userId: row.user_id,
    actionType: row.action_type,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    changes: row.changes
      ? (typeof row.changes === 'string' ? JSON.parse(row.changes) : row.changes)
      : undefined,
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    createdAt: row.created_at,
  };
}

