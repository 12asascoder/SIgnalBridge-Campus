/**
 * Seed Data Script
 * Populates database with realistic sample data
 */

import { initializeFirebase } from '../config/firebase.js';
import { initializeDatabase, getPool } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import dotenv from 'dotenv';

dotenv.config();

const SKILLS = [
  'JavaScript', 'Python', 'Java', 'React', 'Node.js', 'SQL', 'MongoDB',
  'Docker', 'Kubernetes', 'AWS', 'Machine Learning', 'Data Structures',
  'Algorithms', 'System Design', 'REST APIs', 'GraphQL', 'TypeScript',
  'Git', 'CI/CD', 'Agile', 'Product Management', 'UI/UX Design'
];

const COLLEGES = [
  { id: 'college_1', name: 'Tech University' },
  { id: 'college_2', name: 'Engineering College' },
  { id: 'college_3', name: 'State University' },
];

const COMPANIES = [
  { id: 'company_1', name: 'TechCorp' },
  { id: 'company_2', name: 'DataSystems' },
  { id: 'company_3', name: 'CloudTech' },
];

const ROLES = [
  {
    id: 'role_1',
    name: 'Software Engineer',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git'],
    minCgpa: 7.0,
    minReadiness: 0.7,
    maxVolatility: 0.5,
  },
  {
    id: 'role_2',
    name: 'Data Scientist',
    requiredSkills: ['Python', 'Machine Learning', 'SQL', 'Data Structures'],
    minCgpa: 7.5,
    minReadiness: 0.75,
    maxVolatility: 0.4,
  },
  {
    id: 'role_3',
    name: 'DevOps Engineer',
    requiredSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git'],
    minCgpa: 7.0,
    minReadiness: 0.7,
    maxVolatility: 0.5,
  },
];

async function seedUsers() {
  const pool = getPool();
  const db = getFirestore();

  // Create sample students
  const students = [];
  for (let i = 1; i <= 20; i++) {
    const college = COLLEGES[i % COLLEGES.length];
    const studentId = `student_${i}`;
    
    await pool.query(`
      INSERT INTO users (id, email, name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [
      studentId,
      `student${i}@example.com`,
      `Student ${i}`,
      'student'
    ]);

    await pool.query(`
      INSERT INTO students (user_id, college_id, college_name, cgpa, batch, department)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (user_id) DO NOTHING
    `, [
      studentId,
      college.id,
      college.name,
      7.0 + Math.random() * 2, // CGPA between 7.0 and 9.0
      '2024',
      i % 2 === 0 ? 'Computer Science' : 'Information Technology'
    ]);

    students.push({ id: studentId, college });
  }

  // Create sample recruiters
  for (let i = 1; i <= 3; i++) {
    const company = COMPANIES[i - 1];
    const recruiterId = `recruiter_${i}`;
    
    await pool.query(`
      INSERT INTO users (id, email, name, role, created_at, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [
      recruiterId,
      `recruiter${i}@example.com`,
      `Recruiter ${i}`,
      'recruiter'
    ]);

    await pool.query(`
      INSERT INTO recruiters (user_id, company_id, company_name)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id) DO NOTHING
    `, [recruiterId, company.id, company.name]);
  }

  // Create placement cell
  const placementCellId = 'placement_1';
  await pool.query(`
    INSERT INTO users (id, email, name, role, created_at, updated_at)
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO NOTHING
  `, [
    placementCellId,
    'placement@example.com',
    'Placement Cell',
    'placement_cell'
  ]);

  await pool.query(`
    INSERT INTO placement_cells (user_id, college_id, college_name)
    VALUES ($1, $2, $3)
    ON CONFLICT (user_id) DO NOTHING
  `, [placementCellId, COLLEGES[0].id, COLLEGES[0].name]);

  return students;
}

async function seedRoles() {
  const db = getFirestore();
  const pool = getPool();

  for (const role of ROLES) {
    // Store in Firestore
    await db.collection('roles').doc(role.id).set({
      ...role,
      createdAt: new Date(),
    });

    // Store in PostgreSQL
    await pool.query(`
      INSERT INTO roles (id, name, company_id, required_skills, min_cgpa, min_readiness, max_volatility, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `, [
      role.id,
      role.name,
      null, // Public roles
      JSON.stringify(role.requiredSkills),
      role.minCgpa,
      role.minReadiness,
      role.maxVolatility,
    ]);
  }
}

async function seedSkillEvidence(students: any[]) {
  const db = getFirestore();

  for (const student of students) {
    // Generate 5-15 skill evidence per student
    const evidenceCount = 5 + Math.floor(Math.random() * 10);
    
    for (let i = 0; i < evidenceCount; i++) {
      const skillName = SKILLS[Math.floor(Math.random() * SKILLS.length)];
      const provenance = ['course', 'project', 'self_learning'][Math.floor(Math.random() * 3)];
      const daysAgo = Math.floor(Math.random() * 180); // Within last 6 months
      const timestamp = new Date();
      timestamp.setDate(timestamp.getDate() - daysAgo);

      await db.collection('skill_evidence').add({
        studentId: student.id,
        skillName,
        skillCategory: 'technical',
        provenance,
        provenanceId: provenance === 'course' ? `course_${Math.floor(Math.random() * 5)}` : undefined,
        evidenceType: ['code_artifact', 'task_trace'][Math.floor(Math.random() * 2)],
        evidenceData: {
          description: `Evidence for ${skillName}`,
          url: `https://example.com/${skillName.toLowerCase()}`,
        },
        timestamp,
        strength: 0.5 + Math.random() * 0.5, // 0.5 to 1.0
        verified: Math.random() > 0.3, // 70% verified
      });
    }
  }
}

async function seedFailureAttempts(students: any[]) {
  const db = getFirestore();

  for (const student of students) {
    // Generate 2-8 failure attempts per student
    const failureCount = 2 + Math.floor(Math.random() * 6);
    
    for (let i = 0; i < failureCount; i++) {
      const skillName = SKILLS[Math.floor(Math.random() * SKILLS.length)];
      const daysAgo = Math.floor(Math.random() * 90);
      const failureTimestamp = new Date();
      failureTimestamp.setDate(failureTimestamp.getDate() - daysAgo);

      const recovered = Math.random() > 0.3; // 70% recovery rate
      const recoveryTimestamp = recovered
        ? new Date(failureTimestamp.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000) // Within 7 days
        : undefined;

      await db.collection('failure_attempts').add({
        studentId: student.id,
        skillName,
        taskId: `task_${Date.now()}_${i}`,
        taskType: 'coding_challenge',
        failureReason: `Failed to implement ${skillName} correctly`,
        failureTimestamp,
        recoveryTimestamp,
        recoveryMethod: recovered ? 'self_study' : undefined,
        retryCount: Math.floor(Math.random() * 5) + 1,
        misconceptionPattern: recovered ? undefined : 'conceptual_gap',
      });
    }
  }
}

async function seedCourses() {
  const db = getFirestore();

  const courses = [
    { id: 'course_1', name: 'Data Structures and Algorithms', collegeId: COLLEGES[0].id },
    { id: 'course_2', name: 'Web Development', collegeId: COLLEGES[0].id },
    { id: 'course_3', name: 'Machine Learning Fundamentals', collegeId: COLLEGES[0].id },
  ];

  for (const course of courses) {
    await db.collection('courses').doc(course.id).set({
      ...course,
      createdAt: new Date(),
    });
  }
}

async function main() {
  try {
    console.log('🌱 Starting seed...');
    
    await initializeFirebase();
    await initializeDatabase();
    
    console.log('📊 Seeding users...');
    const students = await seedUsers();
    
    console.log('💼 Seeding roles...');
    await seedRoles();
    
    console.log('🎯 Seeding skill evidence...');
    await seedSkillEvidence(students);
    
    console.log('❌ Seeding failure attempts...');
    await seedFailureAttempts(students);
    
    console.log('📚 Seeding courses...');
    await seedCourses();
    
    console.log('✅ Seed completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
}

main();

