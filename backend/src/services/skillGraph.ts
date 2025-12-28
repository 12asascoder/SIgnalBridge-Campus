/**
 * Skill Graph Service
 * Skill Graph as Decision Primitive - operationalize in matching
 */

import { getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import { calculateSkillSignal } from './signalEngine.js';
import type { SkillGraphEdge, SkillGraphMatch } from '../../../shared/types/governance.js';

/**
 * Create or update skill graph edge
 */
export async function upsertSkillGraphEdge(
  edge: Omit<SkillGraphEdge, 'id' | 'createdAt'>
): Promise<SkillGraphEdge> {
  try {
    const pool = getPool();
    const edgeId = `edge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await pool.query(`
      INSERT INTO skill_graph_edges (
        id, student_id, skill_name, related_skill, relationship_type,
        weight, last_used, freshness_score, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, $7, CURRENT_TIMESTAMP)
      ON CONFLICT (student_id, skill_name, related_skill) DO UPDATE SET
        weight = $6,
        last_used = CURRENT_TIMESTAMP,
        freshness_score = $7
      RETURNING *
    `, [
      edgeId,
      edge.studentId,
      edge.skillName,
      edge.relatedSkill,
      edge.relationshipType,
      edge.weight,
      edge.freshnessScore || 1.0,
    ]);

    return mapEdgeRow(result.rows[0]);
  } catch (error) {
    console.error('Failed to upsert skill graph edge:', error);
    throw error;
  }
}

/**
 * Get skill graph for a student
 */
export async function getSkillGraph(studentId: string): Promise<SkillGraphEdge[]> {
  try {
    const pool = getPool();
    
    const result = await pool.query(`
      SELECT * FROM skill_graph_edges
      WHERE student_id = $1
      ORDER BY weight DESC, last_used DESC
    `, [studentId]);

    return result.rows.map(mapEdgeRow);
  } catch (error) {
    console.error('Failed to get skill graph:', error);
    return [];
  }
}

/**
 * Calculate skill match using graph (decision primitive)
 */
export async function calculateSkillGraphMatch(
  studentId: string,
  requiredSkills: string[]
): Promise<SkillGraphMatch[]> {
  try {
    const graph = await getSkillGraph(studentId);
    const matches: SkillGraphMatch[] = [];

    for (const requiredSkill of requiredSkills) {
      // Get skill signal
      const signal = await calculateSkillSignal(studentId, requiredSkill);
      
      // Calculate provenance weight
      const totalEvidence = signal.provenance.course + 
                           signal.provenance.project + 
                           signal.provenance.self_learning + 
                           signal.provenance.company_task;
      const provenanceWeight = totalEvidence > 0 
        ? (signal.provenance.project * 0.4 + 
           signal.provenance.company_task * 0.3 + 
           signal.provenance.course * 0.2 + 
           signal.provenance.self_learning * 0.1) / totalEvidence
        : 0;

      // Calculate freshness weight (decay-adjusted)
      const daysSinceReinforcement = Math.floor(
        (Date.now() - new Date(signal.lastReinforced).getTime()) / (1000 * 60 * 60 * 24)
      );
      const freshnessWeight = Math.max(0, 1.0 - (daysSinceReinforcement / signal.halfLife));

      // Calculate depth weight (related skills in graph)
      const relatedSkills = graph.filter(e => 
        e.skillName === requiredSkill || e.relatedSkill === requiredSkill
      );
      const depthWeight = Math.min(1.0, relatedSkills.length / 5.0);

      // Calculate trajectory weight (based on evidence count trend)
      const trajectoryWeight = Math.min(1.0, signal.evidenceCount / 10.0);

      // Total weight calculation
      const totalWeight = (
        signal.currentStrength * 0.4 +
        provenanceWeight * 0.3 +
        freshnessWeight * 0.15 +
        depthWeight * 0.1 +
        trajectoryWeight * 0.05
      );

      matches.push({
        skillName: requiredSkill,
        matchScore: signal.currentStrength,
        provenanceWeight,
        freshnessWeight,
        depthWeight,
        trajectoryWeight,
        totalWeight,
      });
    }

    return matches.sort((a, b) => b.totalWeight - a.totalWeight);
  } catch (error) {
    console.error('Failed to calculate skill graph match:', error);
    return [];
  }
}

/**
 * Update freshness scores (decay over time)
 */
export async function updateSkillFreshness(studentId: string): Promise<void> {
  try {
    const pool = getPool();
    const graph = await getSkillGraph(studentId);
    
    for (const edge of graph) {
      if (!edge.lastUsed) continue;
      
      const daysSinceUse = Math.floor(
        (Date.now() - new Date(edge.lastUsed).getTime()) / (1000 * 60 * 60 * 24)
      );
      
      // Exponential decay: freshness = base * e^(-decayRate * days)
      const decayRate = 0.01; // 1% per day
      const freshnessScore = Math.max(0, edge.weight * Math.exp(-decayRate * daysSinceUse));
      
      await pool.query(`
        UPDATE skill_graph_edges
        SET freshness_score = $1
        WHERE id = $2
      `, [freshnessScore, edge.id]);
    }
  } catch (error) {
    console.error('Failed to update skill freshness:', error);
  }
}

/**
 * Build skill graph from evidence (auto-discovery)
 */
export async function buildSkillGraphFromEvidence(studentId: string): Promise<void> {
  try {
    const db = getFirestore();
    if (!db) return;

    // Get all skill evidence
    const evidenceSnapshot = await db.collection('skill_evidence')
      .where('studentId', '==', studentId)
      .get();

    const skillEvidence: Record<string, any[]> = {};
    
    evidenceSnapshot.docs.forEach(doc => {
      const data = doc.data();
      const skillName = data.skillName;
      if (!skillEvidence[skillName]) {
        skillEvidence[skillName] = [];
      }
      skillEvidence[skillName].push(data);
    });

    const skills = Object.keys(skillEvidence);
    
    // Create edges between skills that appear together
    for (let i = 0; i < skills.length; i++) {
      for (let j = i + 1; j < skills.length; j++) {
        const skill1 = skills[i];
        const skill2 = skills[j];
        
        // Check if skills appear in same project/course
        const skill1Provenance = skillEvidence[skill1].map(e => e.provenanceId).filter(Boolean);
        const skill2Provenance = skillEvidence[skill2].map(e => e.provenanceId).filter(Boolean);
        
        const commonProvenance = skill1Provenance.filter(id => skill2Provenance.includes(id));
        
        if (commonProvenance.length > 0) {
          // Skills are related
          await upsertSkillGraphEdge({
            studentId,
            skillName: skill1,
            relatedSkill: skill2,
            relationshipType: 'related',
            weight: Math.min(1.0, commonProvenance.length / 3.0),
            freshnessScore: 1.0,
          });
        }
      }
    }
  } catch (error) {
    console.error('Failed to build skill graph from evidence:', error);
  }
}

/**
 * Map database row to SkillGraphEdge
 */
function mapEdgeRow(row: any): SkillGraphEdge {
  return {
    id: row.id,
    studentId: row.student_id,
    skillName: row.skill_name,
    relatedSkill: row.related_skill,
    relationshipType: row.relationship_type,
    weight: parseFloat(row.weight) || 1.0,
    lastUsed: row.last_used,
    freshnessScore: parseFloat(row.freshness_score) || 1.0,
    createdAt: row.created_at,
  };
}

