/**
 * Portfolio Integration Service
 * GitHub, Behance, Kaggle, LeetCode sync
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';

export interface PortfolioIntegration {
  id: string;
  studentId: string;
  platform: 'github' | 'behance' | 'kaggle' | 'leetcode' | 'portfolio_website' | 'linkedin';
  username: string;
  accessToken?: string;
  verified: boolean;
  lastSynced?: Date;
  syncedData: {
    repositories?: any[];
    contributions?: any;
    projects?: any[];
    competitions?: any[];
    solvedProblems?: any[];
  };
  createdAt: Date;
}

/**
 * Connect portfolio platform
 */
export async function connectPortfolio(
  integration: Omit<PortfolioIntegration, 'id' | 'createdAt' | 'verified' | 'lastSynced' | 'syncedData'>
): Promise<PortfolioIntegration> {
  try {
    const pool = getPool();
    const integrationId = `portfolio_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    let result;
    try {
      result = await pool.query(`
        INSERT INTO portfolio_integrations (
          id, student_id, platform, username, access_token, verified, synced_data, created_at
        )
        VALUES ($1, $2, $3, $4, $5, false, '{}', CURRENT_TIMESTAMP)
        ON CONFLICT (student_id, platform) DO UPDATE SET
          username = $4,
          access_token = $5
        RETURNING *
      `, [
        integrationId,
        integration.studentId,
        integration.platform,
        integration.username,
        integration.accessToken || null,
      ]);
    } catch (dbError) {
      // If database fails, use Firestore
      const db = getFirestore();
      await db.collection('portfolio_integrations').doc(integrationId).set({
        id: integrationId,
        studentId: integration.studentId,
        platform: integration.platform,
        username: integration.username,
        accessToken: integration.accessToken,
        verified: false,
        syncedData: {},
        createdAt: new Date(),
      }, { merge: true });
      
      return {
        id: integrationId,
        studentId: integration.studentId,
        platform: integration.platform,
        username: integration.username,
        accessToken: integration.accessToken,
        verified: false,
        syncedData: {},
        createdAt: new Date(),
      };
    }

    // Trigger sync
    await syncPortfolioData(integrationId, integration.platform, integration.username, integration.accessToken);

    return mapIntegrationRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to connect portfolio:', error);
    throw error;
  }
}

/**
 * Sync portfolio data from external platform
 */
export async function syncPortfolioData(
  integrationId: string,
  platform: PortfolioIntegration['platform'],
  username: string,
  accessToken?: string
): Promise<void> {
  try {
    const pool = getPool();
    const syncedData: any = {};

    // Simulate API calls to external platforms
    // In production, use actual APIs (GitHub API, Kaggle API, etc.)
    if (platform === 'github') {
      // Mock GitHub data
      syncedData.repositories = [
        { name: 'project-1', stars: 10, language: 'TypeScript', updatedAt: new Date() },
        { name: 'project-2', stars: 5, language: 'Python', updatedAt: new Date() },
      ];
      syncedData.contributions = {
        totalCommits: 150,
        totalRepos: 12,
        languages: ['TypeScript', 'Python', 'JavaScript'],
      };
    } else if (platform === 'kaggle') {
      syncedData.competitions = [
        { name: 'Competition 1', rank: 50, score: 0.85 },
      ];
    } else if (platform === 'leetcode') {
      syncedData.solvedProblems = [
        { difficulty: 'Easy', count: 50 },
        { difficulty: 'Medium', count: 30 },
        { difficulty: 'Hard', count: 10 },
      ];
    }

    await pool.query(`
      UPDATE portfolio_integrations
      SET 
        synced_data = $1,
        verified = true,
        last_synced = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [JSON.stringify(syncedData), integrationId]);

    // Update skill evidence from portfolio
    const integration = await getPortfolioIntegration(integrationId);
    if (integration) {
      await updateSkillsFromPortfolio(integration.studentId, platform, syncedData);
    }
  } catch (error) {
    console.error('Failed to sync portfolio data:', error);
  }
}

/**
 * Update skills from portfolio data
 */
async function updateSkillsFromPortfolio(
  studentId: string,
  platform: PortfolioIntegration['platform'],
  data: any
): Promise<void> {
  try {
    const db = getFirestore();
    if (!db) return;

    const skills: string[] = [];

    if (platform === 'github' && data.repositories) {
      // Extract skills from GitHub repos
      data.repositories.forEach((repo: any) => {
        if (repo.language) {
          skills.push(repo.language);
        }
      });
      if (data.contributions?.languages) {
        skills.push(...data.contributions.languages);
      }
    } else if (platform === 'kaggle' && data.competitions) {
      skills.push('Machine Learning', 'Data Science');
    } else if (platform === 'leetcode' && data.solvedProblems) {
      skills.push('Problem Solving', 'Algorithms', 'Data Structures');
    }

    // Add skill evidence for each skill
    for (const skill of [...new Set(skills)]) {
      await db.collection('skill_evidence').add({
        studentId,
        skillName: skill,
        skillCategory: 'portfolio',
        provenance: 'project',
        provenanceId: `portfolio_${platform}`,
        evidenceType: 'code_artifact',
        evidenceData: { platform, source: 'portfolio_sync' },
        timestamp: new Date(),
        strength: 0.8, // High strength for verified portfolio
        verified: true,
      });
    }
  } catch (error) {
    console.error('Failed to update skills from portfolio:', error);
  }
}

/**
 * Get portfolio integration
 */
export async function getPortfolioIntegration(integrationId: string): Promise<PortfolioIntegration | null> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM portfolio_integrations WHERE id = $1
    `, [integrationId]);

    if (result.rows.length === 0) {
      return null;
    }

    return mapIntegrationRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to get portfolio integration:', error);
    return null;
  }
}

/**
 * Get all portfolio integrations for a student
 */
export async function getStudentPortfolios(studentId: string): Promise<PortfolioIntegration[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM portfolio_integrations
      WHERE student_id = $1
      ORDER BY last_synced DESC NULLS LAST
    `, [studentId]);

    return result.rows.map(mapIntegrationRow);
  } catch (error) {
    console.error('Failed to get student portfolios:', error);
    return [];
  }
}

function mapIntegrationRow(row: any): PortfolioIntegration {
  return {
    id: row.id,
    studentId: row.student_id,
    platform: row.platform,
    username: row.username,
    accessToken: row.access_token,
    verified: row.verified,
    lastSynced: row.last_synced,
    syncedData: row.synced_data
      ? (typeof row.synced_data === 'string' ? JSON.parse(row.synced_data) : row.synced_data)
      : {},
    createdAt: row.created_at,
  };
}

