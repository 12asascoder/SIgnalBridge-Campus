/**
 * Governance and Campus Control Types
 * For ASTRAHIRE OS-like features
 */

// University and Campus Governance
export interface University {
  id: string;
  name: string;
  code: string;
  domain?: string;
  naacGrade?: string;
  nbaAccredited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlacementPolicy {
  id: string;
  universityId: string;
  placementCellId: string;
  policyType: 'cgpa' | 'branch' | 'cap' | 'visibility' | 'recruiter_access';
  policyConfig: {
    minCgpa?: number;
    allowedBranches?: string[];
    maxApplications?: number;
    visibilityRules?: Record<string, any>;
    recruiterAccessRules?: Record<string, any>;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobPosting {
  id: string;
  recruiterId: string;
  roleId: string;
  title: string;
  description: string;
  universityIds: string[]; // Campus-scoped visibility
  status: 'pending' | 'approved' | 'rejected' | 'closed';
  placementCellApproverId?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Career Ledger (Immutable Timeline)
export interface CareerLedgerEntry {
  id: string;
  studentId: string;
  eventType: 'resume_update' | 'skill_added' | 'skill_removed' | 'skill_updated' | 'evidence_added' | 'application' | 'interview' | 'offer' | 'accept' | 'reject';
  eventData: Record<string, any>;
  previousState?: Record<string, any>;
  agentId?: string;
  agentReasoning?: string;
  driftDetected: boolean;
  driftDetails?: {
    field: string;
    oldValue: any;
    newValue: any;
    driftType: 'inflation' | 'deflation' | 'contradiction';
  };
  createdAt: Date;
}

export interface ResumeVersion {
  id: string;
  studentId: string;
  versionNumber: number;
  resumeData: {
    personalInfo: Record<string, any>;
    education: any[];
    experience: any[];
    skills: string[];
    projects: any[];
  };
  diffFromPrevious?: {
    added: Record<string, any>;
    removed: Record<string, any>;
    modified: Record<string, any>;
  };
  createdBy: 'student' | 'agent' | 'system';
  createdAt: Date;
}

// Hiring Workflows (ATS Pipeline)
export interface HiringWorkflow {
  id: string;
  jobPostingId: string;
  studentId: string;
  recruiterId: string;
  status: 'applied' | 'shortlisted' | 'interview_scheduled' | 'interview_completed' | 'offer_extended' | 'offer_accepted' | 'offer_rejected' | 'joined' | 'rejected';
  currentStage: string;
  stagesCompleted: string[];
  interviewFeedback?: {
    round: number;
    interviewer: string;
    feedback: string;
    rating: number;
    timestamp: Date;
  }[];
  offerDetails?: {
    position: string;
    salary: number;
    location: string;
    startDate: Date;
    benefits: string[];
    extendedAt: Date;
    expiresAt: Date;
  };
  joiningProbability: number; // 0-1
  offerReneged: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Trust and Accountability
export interface RecruiterTrustIndex {
  id: string;
  recruiterId: string;
  reliabilityScore: number; // 0-1
  offerRenegeCount: number;
  offerAcceptanceRate: number; // 0-1
  responseTimeAvg: number; // hours
  studentFeedbackAvg: number; // 0-1
  lastUpdated: Date;
}

export interface StudentTrustScore {
  id: string;
  studentId: string;
  careerTrustScore: number; // 0-1
  resumeConsistencyScore: number; // 0-1
  skillVerificationRate: number; // 0-1
  offerAcceptanceRate: number; // 0-1
  lastUpdated: Date;
}

// AI Agent Governance
export interface AgentExecution {
  id: string;
  agentId: string;
  agentName: string;
  executionType: string;
  inputData: Record<string, any>;
  outputData?: Record<string, any>;
  reasoning?: string;
  status: 'running' | 'completed' | 'failed' | 'paused' | 'overridden';
  pausedBy?: string;
  overriddenBy?: string;
  overrideReason?: string;
  costEstimate: number;
  createdAt: Date;
  completedAt?: Date;
}

export interface AgentGovernance {
  agentId: string;
  agentName: string;
  isPaused: boolean;
  pausedBy?: string;
  pausedAt?: Date;
  pauseReason?: string;
  overrideCount: number;
  lastOverrideAt?: Date;
  canOverride: boolean;
  requiresApproval: boolean;
}

// Consent and Compliance
export interface ConsentRecord {
  id: string;
  studentId: string;
  consentType: 'profile_visibility' | 'skill_sharing' | 'resume_sharing' | 'data_analytics';
  grantedTo?: string;
  grantedToType?: 'recruiter' | 'placement_cell' | 'university';
  isActive: boolean;
  grantedAt: Date;
  revokedAt?: Date;
}

export interface AuditLog {
  id: string;
  userId: string;
  actionType: string;
  resourceType?: string;
  resourceId?: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

// Skill Graph as Decision Primitive
export interface SkillGraphEdge {
  id: string;
  studentId: string;
  skillName: string;
  relatedSkill: string;
  relationshipType: 'prerequisite' | 'related' | 'complementary' | 'conflicting';
  weight: number; // 0-1
  lastUsed?: Date;
  freshnessScore: number; // 0-1, decays over time
  createdAt: Date;
}

export interface SkillGraphMatch {
  skillName: string;
  matchScore: number; // 0-1
  provenanceWeight: number;
  freshnessWeight: number;
  depthWeight: number;
  trajectoryWeight: number;
  totalWeight: number;
}

