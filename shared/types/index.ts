/**
 * Shared TypeScript types for SignalBridge
 * Used across frontend, backend, and agents
 */

// User and Authentication
export type UserRole = 'student' | 'recruiter' | 'placement_cell';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface Student extends User {
  role: 'student';
  collegeId: string;
  collegeName: string;
  cgpa?: number;
  batch: string;
  department: string;
}

export interface Recruiter extends User {
  role: 'recruiter';
  companyId: string;
  companyName: string;
}

export interface PlacementCell extends User {
  role: 'placement_cell';
  collegeId: string;
  collegeName: string;
}

// Skill and Evidence
export type SkillProvenance = 'course' | 'project' | 'self_learning' | 'company_task';

export interface SkillEvidence {
  id: string;
  studentId: string;
  skillName: string;
  skillCategory: string;
  provenance: SkillProvenance;
  provenanceId?: string; // ID of course/project/etc
  evidenceType: 'code_artifact' | 'task_trace' | 'failure_attempt' | 'validation';
  evidenceData: Record<string, any>;
  timestamp: Date;
  strength: number; // 0-1
  verified: boolean;
}

export interface SkillSignal {
  skillName: string;
  skillCategory: string;
  currentStrength: number; // 0-1, decay-adjusted
  baseStrength: number; // 0-1, before decay
  halfLife: number; // days
  lastReinforced: Date;
  decayRate: number; // per day
  evidenceCount: number;
  provenance: {
    [key in SkillProvenance]: number; // count per provenance type
  };
}

// Failure and Recovery
export interface FailureAttempt {
  id: string;
  studentId: string;
  skillName: string;
  taskId: string;
  taskType: string;
  failureReason: string;
  failureTimestamp: Date;
  recoveryTimestamp?: Date;
  recoveryMethod?: string;
  retryCount: number;
  misconceptionPattern?: string;
}

export interface RecoveryPattern {
  id: string;
  studentId: string;
  skillName: string;
  failureSequence: string[];
  recoveryTime: number; // seconds
  recoveryQuality: number; // 0-1
  timestamp: Date;
}

// Employability Signals
export interface RoleReadiness {
  roleId: string;
  roleName: string;
  readinessScore: number; // 0-1
  confidenceInterval: {
    lower: number;
    upper: number;
  };
  volatilityScore: number; // 0-1, lower is better
  requiredSkills: SkillSignal[];
  missingSkills: string[];
  evidenceCount: number;
  lastUpdated: Date;
}

export interface ReadinessTrajectory {
  studentId: string;
  roleId: string;
  dataPoints: {
    timestamp: Date;
    readinessScore: number;
    volatilityScore: number;
  }[];
}

// Adversarial Validation
export interface ValidationTask {
  id: string;
  studentId: string;
  skillName: string;
  taskVariant: string;
  generatedBy: 'gemini';
  prompt: string;
  evaluationCriteria: {
    processQuality: number; // 0-1
    timeToCorrection: number; // seconds
    retryEntropy: number; // 0-1
    approachQuality: number; // 0-1
  };
  timestamp: Date;
  status: 'pending' | 'completed' | 'failed';
}

// Counterfactual Hiring
export interface HiringSimulation {
  id: string;
  recruiterId: string;
  simulationType: 'with_cgpa' | 'without_cgpa' | 'with_college' | 'without_college';
  candidateIds: string[];
  results: {
    candidateId: string;
    hiredWithFilter: boolean;
    hiredWithoutFilter: boolean;
    readinessScore: number;
    biasDelta: number; // difference in outcome
  }[];
  timestamp: Date;
}

export interface BiasMetrics {
  recruiterId: string;
  totalSimulations: number;
  falseNegatives: number;
  falsePositives: number;
  biasDelta: number; // average
  lastUpdated: Date;
}

// Placement Cell Analytics
export interface CohortReadiness {
  collegeId: string;
  batch: string;
  department?: string;
  roleId: string;
  roleName: string;
  totalStudents: number;
  readyCount: number; // readinessScore > 0.7
  averageReadiness: number;
  supplyGap: number; // readyCount - expectedDemand
  riskLevel: 'low' | 'medium' | 'high';
  lastUpdated: Date;
}

export interface EarlyWarningAlert {
  id: string;
  collegeId: string;
  alertType: 'oversupply' | 'undersupply' | 'skill_gap' | 'volatility_spike';
  roleId: string;
  roleName: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  predictedDate: Date;
  currentGap: number;
  timestamp: Date;
}

export interface TrainingROI {
  courseId: string;
  courseName: string;
  collegeId: string;
  studentsEnrolled: number;
  skillsGenerated: {
    skillName: string;
    studentsWithSkill: number;
    averageStrength: number;
  }[];
  placementImpact: number; // % increase in readiness
  timestamp: Date;
}

// API Request/Response Types
export interface SearchCandidatesRequest {
  roleId: string;
  minReadiness?: number;
  maxVolatility?: number;
  requiredSkills?: string[];
  excludeColleges?: string[];
  excludeCgpa?: boolean;
  limit?: number;
  offset?: number;
}

export interface CandidateComparison {
  candidateId: string;
  student: Student;
  readinessScore: number;
  volatilityScore: number;
  skillSignals: SkillSignal[];
  evidenceCount: number;
  failureRecoveryRate: number;
  trajectory: ReadinessTrajectory;
}

// Agent Outputs
export interface AgentOutput {
  agentId: string;
  agentName: string;
  executionId: string;
  input: Record<string, any>;
  output: Record<string, any>;
  timestamp: Date;
  status: 'success' | 'error';
  error?: string;
}

