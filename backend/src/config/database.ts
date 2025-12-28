/**
 * PostgreSQL Database Configuration
 * Used for users, roles, hiring rules, and structured data
 */

import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

let pool: pg.Pool | null = null;

export async function initializeDatabase() {
  if (pool) {
    return pool;
  }

  const connectionString = process.env.DATABASE_URL || 
    `postgresql://${process.env.DB_USER || 'postgres'}:${process.env.DB_PASSWORD || 'postgres'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'signalbridge'}`;

  pool = new Pool({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Test connection
  try {
    const client = await pool.connect();
    console.log('✅ PostgreSQL connected');
    client.release();
    
    // Initialize schema
    await createTables();
    
    return pool;
  } catch (error: any) {
    console.warn('⚠️  PostgreSQL connection failed:', error.message);
    console.warn('⚠️  Backend will continue without database. Some features may not work.');
    // Don't throw - allow server to start without database
    // return pool; // Return pool anyway, queries will fail but server won't crash
  }
  
  return pool;
}

export function getPool() {
  if (!pool) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return pool;
}

export function hasDatabase() {
  return pool !== null;
}

/**
 * Create database tables if they don't exist
 */
async function createTables() {
  const client = await getPool().connect();
  
  try {
    await client.query('BEGIN');

    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('student', 'recruiter', 'placement_cell')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Students table
    await client.query(`
      CREATE TABLE IF NOT EXISTS students (
        user_id VARCHAR(255) PRIMARY KEY REFERENCES users(id),
        college_id VARCHAR(255) NOT NULL,
        college_name VARCHAR(255) NOT NULL,
        cgpa DECIMAL(3,2),
        batch VARCHAR(50) NOT NULL,
        department VARCHAR(255) NOT NULL
      )
    `);

    // Recruiters table
    await client.query(`
      CREATE TABLE IF NOT EXISTS recruiters (
        user_id VARCHAR(255) PRIMARY KEY REFERENCES users(id),
        company_id VARCHAR(255) NOT NULL,
        company_name VARCHAR(255) NOT NULL
      )
    `);

    // Placement cells table
    await client.query(`
      CREATE TABLE IF NOT EXISTS placement_cells (
        user_id VARCHAR(255) PRIMARY KEY REFERENCES users(id),
        college_id VARCHAR(255) NOT NULL,
        college_name VARCHAR(255) NOT NULL
      )
    `);

    // Roles table (for hiring requirements)
    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        company_id VARCHAR(255),
        required_skills JSONB NOT NULL,
        min_cgpa DECIMAL(3,2),
        min_readiness DECIMAL(3,2),
        max_volatility DECIMAL(3,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Universities table (NEW - Campus Governance)
    await client.query(`
      CREATE TABLE IF NOT EXISTS universities (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) UNIQUE NOT NULL,
        domain VARCHAR(255),
        naac_grade VARCHAR(10),
        nba_accredited BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Placement policies table (NEW - Policy Engine)
    await client.query(`
      CREATE TABLE IF NOT EXISTS placement_policies (
        id VARCHAR(255) PRIMARY KEY,
        university_id VARCHAR(255) REFERENCES universities(id),
        placement_cell_id VARCHAR(255) REFERENCES users(id),
        policy_type VARCHAR(50) NOT NULL CHECK (policy_type IN ('cgpa', 'branch', 'cap', 'visibility', 'recruiter_access')),
        policy_config JSONB NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Job postings table (NEW - Campus-scoped jobs)
    await client.query(`
      CREATE TABLE IF NOT EXISTS job_postings (
        id VARCHAR(255) PRIMARY KEY,
        recruiter_id VARCHAR(255) REFERENCES users(id),
        role_id VARCHAR(255) REFERENCES roles(id),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        university_ids TEXT[] NOT NULL,
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'closed')),
        placement_cell_approver_id VARCHAR(255) REFERENCES users(id),
        approved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Career ledger table (NEW - Immutable career timeline)
    await client.query(`
      CREATE TABLE IF NOT EXISTS career_ledger (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('resume_update', 'skill_added', 'skill_removed', 'skill_updated', 'evidence_added', 'application', 'interview', 'offer', 'accept', 'reject')),
        event_data JSONB NOT NULL,
        previous_state JSONB,
        agent_id VARCHAR(255),
        agent_reasoning TEXT,
        drift_detected BOOLEAN DEFAULT false,
        drift_details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Resume versions table (NEW - Resume versioning)
    await client.query(`
      CREATE TABLE IF NOT EXISTS resume_versions (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        version_number INTEGER NOT NULL,
        resume_data JSONB NOT NULL,
        diff_from_previous JSONB,
        created_by VARCHAR(50) DEFAULT 'student' CHECK (created_by IN ('student', 'agent', 'system')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, version_number)
      )
    `);

    // Parsed resumes table (NEW - Resume Parsing)
    await client.query(`
      CREATE TABLE IF NOT EXISTS parsed_resumes (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        version INTEGER NOT NULL,
        raw_text TEXT NOT NULL,
        structured_data JSONB NOT NULL,
        extracted_skills TEXT[],
        analysis JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Job matches table (NEW - Intelligent Job Matching)
    await client.query(`
      CREATE TABLE IF NOT EXISTS job_matches (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        job_posting_id VARCHAR(255) REFERENCES job_postings(id),
        match_score DECIMAL(3,2) NOT NULL,
        skill_match_score DECIMAL(3,2),
        experience_match_score DECIMAL(3,2),
        education_match_score DECIMAL(3,2),
        cultural_fit_score DECIMAL(3,2),
        ai_analysis JSONB,
        recommendations JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, job_posting_id)
      )
    `);

    // Hiring workflows table (NEW - ATS pipeline)
    await client.query(`
      CREATE TABLE IF NOT EXISTS hiring_workflows (
        id VARCHAR(255) PRIMARY KEY,
        job_posting_id VARCHAR(255) REFERENCES job_postings(id),
        student_id VARCHAR(255) REFERENCES users(id),
        recruiter_id VARCHAR(255) REFERENCES users(id),
        status VARCHAR(50) DEFAULT 'applied' CHECK (status IN ('applied', 'shortlisted', 'interview_scheduled', 'interview_completed', 'offer_extended', 'offer_accepted', 'offer_rejected', 'joined', 'rejected')),
        current_stage VARCHAR(50),
        stages_completed TEXT[],
        interview_feedback JSONB,
        offer_details JSONB,
        joining_probability DECIMAL(3,2),
        offer_reneged BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Recruiter trust index table (NEW - Trust & Accountability)
    await client.query(`
      CREATE TABLE IF NOT EXISTS recruiter_trust_index (
        id VARCHAR(255) PRIMARY KEY,
        recruiter_id VARCHAR(255) REFERENCES users(id),
        reliability_score DECIMAL(3,2) DEFAULT 1.0,
        offer_renege_count INTEGER DEFAULT 0,
        offer_acceptance_rate DECIMAL(3,2),
        response_time_avg INTEGER, -- in hours
        student_feedback_avg DECIMAL(3,2),
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Student trust score table (NEW - Trust & Accountability)
    await client.query(`
      CREATE TABLE IF NOT EXISTS student_trust_scores (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        career_trust_score DECIMAL(3,2) DEFAULT 1.0,
        resume_consistency_score DECIMAL(3,2) DEFAULT 1.0,
        skill_verification_rate DECIMAL(3,2),
        offer_acceptance_rate DECIMAL(3,2),
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // AI agent executions table (NEW - Agent Governance)
    await client.query(`
      CREATE TABLE IF NOT EXISTS agent_executions (
        id VARCHAR(255) PRIMARY KEY,
        agent_id VARCHAR(50) NOT NULL,
        agent_name VARCHAR(255) NOT NULL,
        execution_type VARCHAR(50) NOT NULL,
        input_data JSONB NOT NULL,
        output_data JSONB,
        reasoning TEXT,
        status VARCHAR(50) DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'paused', 'overridden')),
        paused_by VARCHAR(255) REFERENCES users(id),
        overridden_by VARCHAR(255) REFERENCES users(id),
        override_reason TEXT,
        cost_estimate DECIMAL(10,4),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP
      )
    `);

    // Consent and visibility table (NEW - Consent & Compliance)
    await client.query(`
      CREATE TABLE IF NOT EXISTS consent_records (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        consent_type VARCHAR(50) NOT NULL CHECK (consent_type IN ('profile_visibility', 'skill_sharing', 'resume_sharing', 'data_analytics')),
        granted_to VARCHAR(255) REFERENCES users(id),
        granted_to_type VARCHAR(50) CHECK (granted_to_type IN ('recruiter', 'placement_cell', 'university')),
        is_active BOOLEAN DEFAULT true,
        granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        revoked_at TIMESTAMP
      )
    `);

    // Audit logs table (NEW - Compliance)
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) REFERENCES users(id),
        action_type VARCHAR(100) NOT NULL,
        resource_type VARCHAR(50),
        resource_id VARCHAR(255),
        changes JSONB,
        ip_address VARCHAR(50),
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Skill graph edges table (NEW - Skill Graph as Primitive)
    await client.query(`
      CREATE TABLE IF NOT EXISTS skill_graph_edges (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        skill_name VARCHAR(255) NOT NULL,
        related_skill VARCHAR(255) NOT NULL,
        relationship_type VARCHAR(50) CHECK (relationship_type IN ('prerequisite', 'related', 'complementary', 'conflicting')),
        weight DECIMAL(3,2) DEFAULT 1.0,
        last_used TIMESTAMP,
        freshness_score DECIMAL(3,2) DEFAULT 1.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Truth-in-Job Engine tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS salary_structures (
        id VARCHAR(255) PRIMARY KEY,
        job_posting_id VARCHAR(255) REFERENCES job_postings(id),
        base_salary DECIMAL(10,2) NOT NULL,
        variable_pay DECIMAL(10,2),
        stock_options DECIMAL(10,2),
        vesting_schedule JSONB,
        tax_bracket DECIMAL(3,2),
        deductions JSONB,
        benefits JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS alumni_progress (
        id VARCHAR(255) PRIMARY KEY,
        company_id VARCHAR(255) NOT NULL,
        university_id VARCHAR(255) REFERENCES universities(id),
        student_id VARCHAR(255) REFERENCES users(id),
        joined_as VARCHAR(255),
        current_role VARCHAR(255),
        current_level VARCHAR(255),
        years_at_company INTEGER,
        promotion_count INTEGER DEFAULT 0,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS role_day_in_life (
        id VARCHAR(255) PRIMARY KEY,
        job_posting_id VARCHAR(255) REFERENCES job_postings(id),
        video_url TEXT,
        sandbox_tasks JSONB,
        tech_stack TEXT[],
        tools_used TEXT[],
        typical_day_description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Interview Scorecards
    await client.query(`
      CREATE TABLE IF NOT EXISTS interview_scorecards (
        id VARCHAR(255) PRIMARY KEY,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        interviewer_id VARCHAR(255) REFERENCES users(id),
        round_number INTEGER NOT NULL,
        skill_tags JSONB NOT NULL, -- Array of {skill: string, rating: number}
        overall_rating DECIMAL(3,2),
        feedback TEXT,
        strengths TEXT[],
        weaknesses TEXT[],
        recommendation VARCHAR(50) CHECK (recommendation IN ('hire', 'maybe', 'reject')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Rejection Reports
    await client.query(`
      CREATE TABLE IF NOT EXISTS rejection_reports (
        id VARCHAR(255) PRIMARY KEY,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        student_id VARCHAR(255) REFERENCES users(id),
        rejection_reason TEXT,
        skill_analysis JSONB, -- {topSkills: [], weakSkills: [], recommendations: []}
        ai_generated BOOLEAN DEFAULT true,
        improvement_courses JSONB, -- Array of course recommendations
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Portfolio Integration
    await client.query(`
      CREATE TABLE IF NOT EXISTS portfolio_integrations (
        id VARCHAR(255) PRIMARY KEY,
        student_id VARCHAR(255) REFERENCES users(id),
        platform VARCHAR(50) NOT NULL CHECK (platform IN ('github', 'behance', 'kaggle', 'leetcode', 'portfolio_website', 'linkedin')),
        username VARCHAR(255),
        access_token TEXT,
        verified BOOLEAN DEFAULT false,
        last_synced TIMESTAMP,
        synced_data JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Onboarding Quests
    await client.query(`
      CREATE TABLE IF NOT EXISTS onboarding_quests (
        id VARCHAR(255) PRIMARY KEY,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        quest_type VARCHAR(50) CHECK (quest_type IN ('module', 'webinar', 'task', 'meeting')),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        content_url TEXT,
        due_date TIMESTAMP,
        completed BOOLEAN DEFAULT false,
        completed_at TIMESTAMP,
        points INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Internal Marketplace (Pre-joining Internships)
    await client.query(`
      CREATE TABLE IF NOT EXISTS pre_joining_internships (
        id VARCHAR(255) PRIMARY KEY,
        company_id VARCHAR(255) NOT NULL,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        duration_weeks INTEGER,
        stipend DECIMAL(10,2),
        start_date TIMESTAMP,
        end_date TIMESTAMP,
        status VARCHAR(50) DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'completed', 'cancelled')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Workflow Automation
    await client.query(`
      CREATE TABLE IF NOT EXISTS interview_schedules (
        id VARCHAR(255) PRIMARY KEY,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        interview_type VARCHAR(50) CHECK (interview_type IN ('phone', 'video', 'onsite', 'technical', 'hr')),
        scheduled_at TIMESTAMP NOT NULL,
        duration_minutes INTEGER DEFAULT 60,
        interviewer_id VARCHAR(255) REFERENCES users(id),
        meeting_link TEXT,
        status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
        reminder_sent BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Video Interview Sessions (In-Platform Interviews)
    await client.query(`
      CREATE TABLE IF NOT EXISTS interview_sessions (
        id VARCHAR(255) PRIMARY KEY,
        room_id VARCHAR(255) UNIQUE NOT NULL,
        workflow_id VARCHAR(255) REFERENCES hiring_workflows(id),
        interview_schedule_id VARCHAR(255) REFERENCES interview_schedules(id),
        student_id VARCHAR(255) REFERENCES users(id) NOT NULL,
        recruiter_id VARCHAR(255) REFERENCES users(id) NOT NULL,
        round_number INTEGER DEFAULT 1,
        interview_type VARCHAR(50) DEFAULT 'video' CHECK (interview_type IN ('video', 'audio', 'technical', 'hr', 'panel')),
        status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'waiting', 'in_progress', 'completed', 'cancelled', 'abandoned')),
        started_at TIMESTAMP,
        ended_at TIMESTAMP,
        duration_minutes INTEGER,
        recording_url TEXT,
        participants JSONB NOT NULL, -- Array of {userId, role, joinedAt, leftAt, isActive}
        webrtc_config JSONB, -- WebRTC configuration (STUN/TURN servers, etc.)
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS interview_participants (
        id VARCHAR(255) PRIMARY KEY,
        session_id VARCHAR(255) REFERENCES interview_sessions(id) ON DELETE CASCADE,
        user_id VARCHAR(255) REFERENCES users(id) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('student', 'recruiter', 'placement_cell', 'observer')),
        joined_at TIMESTAMP,
        left_at TIMESTAMP,
        is_active BOOLEAN DEFAULT false,
        connection_quality JSONB, -- {audio: 'good', video: 'good', latency: 50}
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) REFERENCES users(id),
        notification_type VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        action_url TEXT,
        read BOOLEAN DEFAULT false,
        sent_via TEXT[] DEFAULT ARRAY['in_app'], -- in_app, email, sms
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Hiring rules table (UPDATED)
    await client.query(`
      CREATE TABLE IF NOT EXISTS hiring_rules (
        id VARCHAR(255) PRIMARY KEY,
        recruiter_id VARCHAR(255) REFERENCES users(id),
        role_id VARCHAR(255) REFERENCES roles(id),
        use_cgpa_filter BOOLEAN DEFAULT true,
        use_college_filter BOOLEAN DEFAULT false,
        allowed_colleges TEXT[],
        skill_graph_weight DECIMAL(3,2) DEFAULT 0.5,
        provenance_weight DECIMAL(3,2) DEFAULT 0.3,
        freshness_weight DECIMAL(3,2) DEFAULT 0.2,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Indexes for performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      CREATE INDEX IF NOT EXISTS idx_students_college ON students(college_id);
      CREATE INDEX IF NOT EXISTS idx_students_batch ON students(batch);
      CREATE INDEX IF NOT EXISTS idx_roles_company ON roles(company_id);
      CREATE INDEX IF NOT EXISTS idx_job_postings_status ON job_postings(status);
      CREATE INDEX IF NOT EXISTS idx_job_postings_university ON job_postings USING GIN(university_ids);
      CREATE INDEX IF NOT EXISTS idx_career_ledger_student ON career_ledger(student_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_hiring_workflows_student ON hiring_workflows(student_id);
      CREATE INDEX IF NOT EXISTS idx_hiring_workflows_job ON hiring_workflows(job_posting_id);
      CREATE INDEX IF NOT EXISTS idx_agent_executions_agent ON agent_executions(agent_id, status);
      CREATE INDEX IF NOT EXISTS idx_consent_records_student ON consent_records(student_id, is_active);
      CREATE INDEX IF NOT EXISTS idx_skill_graph_student ON skill_graph_edges(student_id, skill_name);
      CREATE INDEX IF NOT EXISTS idx_interview_sessions_room ON interview_sessions(room_id);
      CREATE INDEX IF NOT EXISTS idx_interview_sessions_workflow ON interview_sessions(workflow_id);
      CREATE INDEX IF NOT EXISTS idx_interview_sessions_status ON interview_sessions(status);
      CREATE INDEX IF NOT EXISTS idx_interview_participants_session ON interview_participants(session_id, is_active);
      CREATE INDEX IF NOT EXISTS idx_job_matches_student ON job_matches(student_id, match_score DESC);
      CREATE INDEX IF NOT EXISTS idx_job_matches_job ON job_matches(job_posting_id, match_score DESC);
    `);

    await client.query('COMMIT');
    console.log('✅ Database tables initialized');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Failed to create tables:', error);
    throw error;
  } finally {
    client.release();
  }
}

