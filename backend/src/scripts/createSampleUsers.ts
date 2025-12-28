/**
 * Create Sample Users with Full Data
 * Creates complete sample credentials for testing
 */

import { initializeFirebase } from '../config/firebase.js';
import { initializeDatabase, getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import dotenv from 'dotenv';

dotenv.config();

// Sample credentials that will work with Google/GitHub login
const SAMPLE_USERS = {
  student: {
    email: 'student@signalbridge.test',
    name: 'Arnav Puggal',
    role: 'student',
    collegeName: 'Tech University',
    collegeId: 'college_tech',
    cgpa: 8.5,
    batch: '2024',
    department: 'Computer Science',
  },
  recruiter: {
    email: 'recruiter@signalbridge.test',
    name: 'John Recruiter',
    role: 'recruiter',
    companyName: 'TechCorp',
    companyId: 'company_techcorp',
  },
  placement_cell: {
    email: 'placement@signalbridge.test',
    name: 'Placement Coordinator',
    role: 'placement_cell',
    collegeName: 'Tech University',
    collegeId: 'college_tech',
  },
};

const ROLES = [
  {
    id: 'role_sw_engineer',
    name: 'Software Engineer',
    companyId: 'company_techcorp',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git', 'TypeScript'],
    minCgpa: 7.0,
    minReadiness: 0.7,
    maxVolatility: 0.5,
  },
  {
    id: 'role_data_scientist',
    name: 'Data Scientist',
    companyId: 'company_techcorp',
    requiredSkills: ['Python', 'Machine Learning', 'SQL', 'Data Structures', 'Algorithms'],
    minCgpa: 7.5,
    minReadiness: 0.75,
    maxVolatility: 0.4,
  },
  {
    id: 'role_devops',
    name: 'DevOps Engineer',
    companyId: 'company_techcorp',
    requiredSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Linux'],
    minCgpa: 7.0,
    minReadiness: 0.7,
    maxVolatility: 0.5,
  },
];

async function createSampleUsers() {
  const db = getFirestore();
  const pool = getPool();

  const studentId = 'sample_student_1';
  const recruiterId = 'sample_recruiter_1';
  const placementId = 'sample_placement_1';

  // Try PostgreSQL first, fallback to Firestore
  try {
    // Create student
    await pool.query(`
      INSERT INTO users (id, email, name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET email = $2, name = $3, role = $4
    `, [studentId, SAMPLE_USERS.student.email, SAMPLE_USERS.student.name, 'student']);

    await pool.query(`
      INSERT INTO students (user_id, college_id, college_name, cgpa, batch, department)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (user_id) DO UPDATE SET
        college_id = $2, college_name = $3, cgpa = $4, batch = $5, department = $6
    `, [
      studentId,
      SAMPLE_USERS.student.collegeId,
      SAMPLE_USERS.student.collegeName,
      SAMPLE_USERS.student.cgpa,
      SAMPLE_USERS.student.batch,
      SAMPLE_USERS.student.department,
    ]);

    // Create recruiter
    await pool.query(`
      INSERT INTO users (id, email, name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET email = $2, name = $3, role = $4
    `, [recruiterId, SAMPLE_USERS.recruiter.email, SAMPLE_USERS.recruiter.name, 'recruiter']);

    await pool.query(`
      INSERT INTO recruiters (user_id, company_id, company_name)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id) DO UPDATE SET company_id = $2, company_name = $3
    `, [recruiterId, SAMPLE_USERS.recruiter.companyId, SAMPLE_USERS.recruiter.companyName]);

    // Create placement cell
    await pool.query(`
      INSERT INTO users (id, email, name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET email = $2, name = $3, role = $4
    `, [placementId, SAMPLE_USERS.placement_cell.email, SAMPLE_USERS.placement_cell.name, 'placement_cell']);

    await pool.query(`
      INSERT INTO placement_cells (user_id, college_id, college_name)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id) DO UPDATE SET college_id = $2, college_name = $3
    `, [placementId, SAMPLE_USERS.placement_cell.collegeId, SAMPLE_USERS.placement_cell.collegeName]);

    // Create university
    await pool.query(`
      INSERT INTO universities (id, name, domain)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING
    `, [SAMPLE_USERS.student.collegeId, SAMPLE_USERS.student.collegeName, 'techuniversity.edu']);
  } catch (dbError) {
    console.warn('PostgreSQL not available, using Firestore only:', dbError);
  }

  // Always store in Firestore (primary or fallback)
  try {
    await db.collection('users').doc(studentId).set({
      ...SAMPLE_USERS.student,
      id: studentId,
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });

    await db.collection('users').doc(recruiterId).set({
      ...SAMPLE_USERS.recruiter,
      id: recruiterId,
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });

    await db.collection('users').doc(placementId).set({
      ...SAMPLE_USERS.placement_cell,
      id: placementId,
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });
  } catch (firestoreError) {
    console.warn('Firestore not available, data will be created on first login:', firestoreError);
  }

  return { studentId, recruiterId, placementId };
}

async function createRoles() {
  const db = getFirestore();
  const pool = getPool();

  for (const role of ROLES) {
    await db.collection('roles').doc(role.id).set({
      ...role,
      createdAt: new Date(),
    });

    try {
      await pool.query(`
        INSERT INTO roles (id, name, company_id, required_skills, min_cgpa, min_readiness, max_volatility, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          name = $2, company_id = $3, required_skills = $4, min_cgpa = $5, min_readiness = $6, max_volatility = $7
      `, [
        role.id,
        role.name,
        role.companyId,
        JSON.stringify(role.requiredSkills),
        role.minCgpa,
        role.minReadiness,
        role.maxVolatility,
      ]);
    } catch (dbError) {
      console.warn('Failed to store role in PostgreSQL, using Firestore only:', dbError);
    }
  }
}

async function createSkillEvidence(studentId: string) {
  const db = getFirestore();

  const skills = [
    { name: 'JavaScript', category: 'programming', strength: 0.9 },
    { name: 'React', category: 'framework', strength: 0.85 },
    { name: 'Node.js', category: 'backend', strength: 0.8 },
    { name: 'TypeScript', category: 'programming', strength: 0.75 },
    { name: 'SQL', category: 'database', strength: 0.7 },
    { name: 'Git', category: 'tools', strength: 0.9 },
    { name: 'Python', category: 'programming', strength: 0.7 },
    { name: 'Data Structures', category: 'fundamentals', strength: 0.8 },
    { name: 'Algorithms', category: 'fundamentals', strength: 0.75 },
  ];

  const provenances = ['course', 'project', 'self_learning'];
  
  for (const skill of skills) {
    // Create 2-4 evidence per skill
    const evidenceCount = 2 + Math.floor(Math.random() * 3);
    
    for (let i = 0; i < evidenceCount; i++) {
      const provenance = provenances[Math.floor(Math.random() * provenances.length)];
      const daysAgo = Math.floor(Math.random() * 120); // Within last 4 months
      const timestamp = new Date();
      timestamp.setDate(timestamp.getDate() - daysAgo);

      await db.collection('skill_evidence').add({
        studentId,
        skillName: skill.name,
        skillCategory: skill.category,
        provenance,
        provenanceId: provenance === 'course' ? 'course_dsa_101' : `project_${skill.name.toLowerCase()}`,
        evidenceType: provenance === 'project' ? 'code_artifact' : 'task_trace',
        evidenceData: {
          description: `${provenance === 'project' ? 'Project' : 'Course'} work demonstrating ${skill.name}`,
          url: `https://github.com/student/${skill.name.toLowerCase()}-project`,
        },
        timestamp,
        strength: skill.strength + (Math.random() * 0.1 - 0.05), // Add some variance
        verified: true,
      });
    }
  }
}

async function createJobPosting(recruiterId: string, roleId: string) {
  const pool = getPool();
  const db = getFirestore();

  const jobId = `job_${Date.now()}`;
  
  const jobData = {
    id: jobId,
    recruiterId,
    roleId,
    universityId: 'college_tech',
    title: 'Software Engineer - Full Stack',
    description: 'We are looking for a talented Software Engineer to join our team. You will work on building scalable web applications using React and Node.js.',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git'],
    minCgpa: 7.5,
    status: 'approved',
    createdAt: new Date(),
  };

  try {
    await pool.query(`
      INSERT INTO job_postings (
        id, recruiter_id, role_id, university_id, title, description,
        required_skills, min_cgpa, status, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'approved', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [
      jobId,
      recruiterId,
      roleId,
      'college_tech',
      jobData.title,
      jobData.description,
      JSON.stringify(jobData.requiredSkills),
      jobData.minCgpa,
    ]);
  } catch (dbError) {
    console.warn('Failed to store job posting in PostgreSQL, using Firestore only:', dbError);
  }

  // Store in Firestore
  await db.collection('job_postings').doc(jobId).set(jobData, { merge: true });

  return jobId;
}

async function createApplication(studentId: string, jobId: string) {
  const pool = getPool();
  const db = getFirestore();

  const workflowId = `workflow_${Date.now()}`;
  
  const workflowData = {
    id: workflowId,
    jobPostingId: jobId,
    studentId,
    recruiterId: 'sample_recruiter_1',
    status: 'interview_scheduled',
    currentStage: 'interview',
    stagesCompleted: ['applied', 'shortlisted', 'interview_scheduled'],
    joiningProbability: 0.75,
    createdAt: new Date(),
  };

  try {
    await pool.query(`
      INSERT INTO hiring_workflows (
        id, job_posting_id, student_id, recruiter_id, status, current_stage,
        stages_completed, joining_probability, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, 'interview_scheduled', 'interview', 
              ARRAY['applied', 'shortlisted', 'interview_scheduled'], 0.75, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [workflowId, jobId, studentId, 'sample_recruiter_1']);
  } catch (dbError) {
    console.warn('Failed to store workflow in PostgreSQL, using Firestore only:', dbError);
  }

  // Store in Firestore
  await db.collection('hiring_workflows').doc(workflowId).set(workflowData, { merge: true });

  // Create interview schedule
  const interviewId = `interview_${Date.now()}`;
  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + 2); // 2 days from now

  const interviewData = {
    id: interviewId,
    workflowId,
    interviewType: 'video',
    scheduledAt,
    durationMinutes: 60,
    interviewerId: 'sample_recruiter_1',
    status: 'scheduled',
    createdAt: new Date(),
  };

  try {
    await pool.query(`
      INSERT INTO interview_schedules (
        id, workflow_id, interview_type, scheduled_at, duration_minutes,
        interviewer_id, status, created_at
      )
      VALUES ($1, $2, 'video', $3, 60, $4, 'scheduled', CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [interviewId, workflowId, scheduledAt, 'sample_recruiter_1']);
  } catch (dbError) {
    console.warn('Failed to store interview in PostgreSQL, using Firestore only:', dbError);
  }

  // Store in Firestore
  await db.collection('interview_schedules').doc(interviewId).set(interviewData, { merge: true });

  return { workflowId, interviewId };
}

async function createPortfolioIntegration(studentId: string) {
  const pool = getPool();
  const db = getFirestore();

  const portfolioId = `portfolio_${Date.now()}`;
  const syncedData = {
    repositories: [
      { name: 'ecommerce-app', stars: 15, language: 'TypeScript', updatedAt: new Date() },
      { name: 'ml-project', stars: 8, language: 'Python', updatedAt: new Date() },
    ],
    contributions: {
      totalCommits: 120,
      totalRepos: 8,
      languages: ['TypeScript', 'Python', 'JavaScript'],
    },
  };

  try {
    await pool.query(`
      INSERT INTO portfolio_integrations (
        id, student_id, platform, username, verified, synced_data, created_at
      )
      VALUES ($1, $2, 'github', 'arnavpuggal', true, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (student_id, platform) DO UPDATE SET verified = true, synced_data = $3
    `, [portfolioId, studentId, JSON.stringify(syncedData)]);
  } catch (dbError) {
    console.warn('Failed to store portfolio in PostgreSQL, using Firestore only:', dbError);
  }

  // Store in Firestore
  await db.collection('portfolio_integrations').doc(portfolioId).set({
    id: portfolioId,
    studentId,
    platform: 'github',
    username: 'arnavpuggal',
    verified: true,
    syncedData,
    createdAt: new Date(),
  }, { merge: true });
}

async function main() {
  try {
    console.log('🌱 Creating sample users with full data...');
    
    await initializeFirebase();
    await initializeDatabase();
    
    console.log('👤 Creating users...');
    const { studentId, recruiterId, placementId } = await createSampleUsers();
    
    console.log('💼 Creating roles...');
    await createRoles();
    
    console.log('🎯 Creating skill evidence...');
    await createSkillEvidence(studentId);
    
    console.log('💼 Creating job posting...');
    const jobId = await createJobPosting(recruiterId, 'role_sw_engineer');
    
    console.log('📝 Creating application...');
    await createApplication(studentId, jobId);
    
    console.log('🔗 Creating portfolio integration...');
    await createPortfolioIntegration(studentId);
    
    console.log('\n✅ Sample users created successfully!');
    console.log('\n📋 Sample Credentials:');
    console.log('\n👨‍🎓 STUDENT:');
    console.log(`   Email: ${SAMPLE_USERS.student.email}`);
    console.log(`   Name: ${SAMPLE_USERS.student.name}`);
    console.log(`   Use this email with Google/GitHub login`);
    
    console.log('\n👔 RECRUITER:');
    console.log(`   Email: ${SAMPLE_USERS.recruiter.email}`);
    console.log(`   Name: ${SAMPLE_USERS.recruiter.name}`);
    console.log(`   Use this email with Google/GitHub login`);
    
    console.log('\n🏫 PLACEMENT CELL:');
    console.log(`   Email: ${SAMPLE_USERS.placement_cell.email}`);
    console.log(`   Name: ${SAMPLE_USERS.placement_cell.name}`);
    console.log(`   Use this email with Google/GitHub login`);
    
    console.log('\n💡 Note: You need to sign in with Google/GitHub using these emails.');
    console.log('   The backend will match the email and load the sample user data.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to create sample users:', error);
    process.exit(1);
  }
}

main();

