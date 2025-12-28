/**
 * Seed Demo Data Script
 * Creates full sample data for demo users
 */

import { initializeFirebase } from '../config/firebase.js';
import { initializeDatabase, getPool, hasDatabase } from '../config/database.js';
import { getFirestore } from '../config/firebase.js';
import dotenv from 'dotenv';

dotenv.config();

const DEMO_USER_IDS = {
  student: 'demo_student_1',
  recruiter: 'demo_recruiter_1',
  placement_cell: 'demo_placement_1',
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

async function seedRoles() {
  const db = getFirestore();

  for (const role of ROLES) {
    await db.collection('roles').doc(role.id).set({
      ...role,
      createdAt: new Date(),
    });

    if (hasDatabase()) {
      try {
        const pool = getPool();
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
        console.warn('Failed to store role in PostgreSQL:', dbError);
      }
    }
  }
}

async function seedStudentSkillEvidence(studentId?: string) {
  const db = getFirestore();
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  const skills = [
    { name: 'JavaScript', category: 'programming', strength: 0.9, count: 4 },
    { name: 'React', category: 'framework', strength: 0.85, count: 3 },
    { name: 'Node.js', category: 'backend', strength: 0.8, count: 3 },
    { name: 'TypeScript', category: 'programming', strength: 0.75, count: 2 },
    { name: 'SQL', category: 'database', strength: 0.7, count: 2 },
    { name: 'Git', category: 'tools', strength: 0.9, count: 4 },
    { name: 'Python', category: 'programming', strength: 0.7, count: 2 },
    { name: 'Data Structures', category: 'fundamentals', strength: 0.8, count: 3 },
    { name: 'Algorithms', category: 'fundamentals', strength: 0.75, count: 2 },
  ];

  const provenances = ['course', 'project', 'self_learning'];
  
  for (const skill of skills) {
    for (let i = 0; i < skill.count; i++) {
      const provenance = provenances[Math.floor(Math.random() * provenances.length)];
      const daysAgo = Math.floor(Math.random() * 120);
      const timestamp = new Date();
      timestamp.setDate(timestamp.getDate() - daysAgo);

      await db.collection('skill_evidence').add({
        studentId: targetStudentId,
        skillName: skill.name,
        skillCategory: skill.category,
        provenance,
        provenanceId: provenance === 'course' ? 'course_dsa_101' : `project_${skill.name.toLowerCase()}`,
        evidenceType: provenance === 'project' ? 'code_artifact' : 'task_trace',
        evidenceData: {
          description: `${provenance === 'project' ? 'Project' : 'Course'} work demonstrating ${skill.name}`,
          url: `https://github.com/arnavpuggal/${skill.name.toLowerCase()}-project`,
        },
        timestamp,
        strength: skill.strength + (Math.random() * 0.1 - 0.05),
        verified: true,
      });
    }
  }
}

async function seedJobPosting(recruiterId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetRecruiterId = recruiterId || DEMO_USER_IDS.recruiter;

  const jobId = `job_${Date.now()}`;
  const jobData = {
    id: jobId,
    recruiterId: targetRecruiterId,
    roleId: 'role_sw_engineer',
    universityId: 'college_tech',
    title: 'Software Engineer - Full Stack',
    description: 'We are looking for a talented Software Engineer to join our team. You will work on building scalable web applications using React and Node.js.',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git'],
    minCgpa: 7.5,
    status: 'approved',
    createdAt: new Date(),
  };

  await db.collection('job_postings').doc(jobId).set(jobData, { merge: true });

  if (pool) {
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
        targetRecruiterId,
        jobData.roleId,
        jobData.universityId,
        jobData.title,
        jobData.description,
        JSON.stringify(jobData.requiredSkills),
        jobData.minCgpa,
      ]);
    } catch (dbError) {
      console.warn('Failed to store job posting in PostgreSQL:', dbError);
    }
  }

  return jobId;
}

async function seedApplication(studentId?: string, recruiterId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;
  const targetRecruiterId = recruiterId || DEMO_USER_IDS.recruiter;

  // Get job posting
  const jobsSnapshot = await db.collection('job_postings').limit(1).get();
  if (jobsSnapshot.empty) {
    console.warn('No job postings found, skipping application creation');
    return;
  }

  const jobId = jobsSnapshot.docs[0].id;
  const workflowId = `workflow_${Date.now()}`;
  
  const workflowData = {
    id: workflowId,
    jobPostingId: jobId,
    studentId: targetStudentId,
    recruiterId,
    status: 'interview_scheduled',
    currentStage: 'interview',
    stagesCompleted: ['applied', 'shortlisted', 'interview_scheduled'],
    joiningProbability: 0.75,
    createdAt: new Date(),
  };

  await db.collection('hiring_workflows').doc(workflowId).set(workflowData, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO hiring_workflows (
          id, job_posting_id, student_id, recruiter_id, status, current_stage,
          stages_completed, joining_probability, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, 'interview_scheduled', 'interview', 
                ARRAY['applied', 'shortlisted', 'interview_scheduled'], 0.75, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO NOTHING
      `, [workflowId, jobId, studentId, recruiterId]);
    } catch (dbError) {
      console.warn('Failed to store workflow in PostgreSQL:', dbError);
    }
  }

  // Create interview schedule
  const interviewId = `interview_${Date.now()}`;
  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + 2);

  const interviewData = {
    id: interviewId,
    workflowId,
    interviewType: 'video',
    scheduledAt,
    durationMinutes: 60,
    interviewerId: targetRecruiterId,
    status: 'scheduled',
    createdAt: new Date(),
  };

  await db.collection('interview_schedules').doc(interviewId).set(interviewData, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO interview_schedules (
          id, workflow_id, interview_type, scheduled_at, duration_minutes,
          interviewer_id, status, created_at
        )
        VALUES ($1, $2, 'video', $3, 60, $4, 'scheduled', CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO NOTHING
      `, [interviewId, workflowId, scheduledAt, targetRecruiterId]);
    } catch (dbError) {
      console.warn('Failed to store interview in PostgreSQL:', dbError);
    }
  }

  return { workflowId, interviewId };
}

async function seedPortfolioIntegration(studentId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  // GitHub Integration
  const githubPortfolioId = `portfolio_github_${Date.now()}`;
  const githubSyncedData = {
    repositories: [
      { name: 'ecommerce-app', stars: 15, language: 'TypeScript', updatedAt: new Date() },
      { name: 'ml-project', stars: 8, language: 'Python', updatedAt: new Date() },
      { name: 'react-dashboard', stars: 12, language: 'JavaScript', updatedAt: new Date() },
    ],
    contributions: {
      totalCommits: 120,
      totalRepos: 8,
      languages: ['TypeScript', 'Python', 'JavaScript'],
    },
  };

  await db.collection('portfolio_integrations').doc(githubPortfolioId).set({
    id: githubPortfolioId,
    studentId: targetStudentId,
    platform: 'github',
    username: 'arnavpuggal',
    profileUrl: 'https://github.com/arnavpuggal',
    verified: true,
    syncedData: githubSyncedData,
    lastSynced: new Date(),
    createdAt: new Date(),
  }, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO portfolio_integrations (
          id, student_id, platform, username, profile_url, verified, synced_data, created_at
        )
        VALUES ($1, $2, 'github', 'arnavpuggal', 'https://github.com/arnavpuggal', true, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id, platform) DO UPDATE SET verified = true, synced_data = $3, profile_url = 'https://github.com/arnavpuggal'
      `, [githubPortfolioId, targetStudentId, JSON.stringify(githubSyncedData)]);
    } catch (dbError) {
      console.warn('Failed to store GitHub portfolio in PostgreSQL:', dbError);
    }
  }

  // LinkedIn Integration
  const linkedinPortfolioId = `portfolio_linkedin_${Date.now()}`;
  await db.collection('portfolio_integrations').doc(linkedinPortfolioId).set({
    id: linkedinPortfolioId,
    studentId: targetStudentId,
    platform: 'linkedin',
    username: 'arnav-puggal',
    profileUrl: 'https://linkedin.com/in/arnav-puggal',
    verified: true,
    syncedData: {
      connections: 500,
      endorsements: 25,
      experience: [
        { title: 'Software Engineering Intern', company: 'TechCorp', duration: 'Summer 2023' },
      ],
    },
    lastSynced: new Date(),
    createdAt: new Date(),
  }, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO portfolio_integrations (
          id, student_id, platform, username, profile_url, verified, synced_data, created_at
        )
        VALUES ($1, $2, 'linkedin', 'arnav-puggal', 'https://linkedin.com/in/arnav-puggal', true, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id, platform) DO UPDATE SET verified = true, synced_data = $3, profile_url = 'https://linkedin.com/in/arnav-puggal'
      `, [linkedinPortfolioId, targetStudentId, JSON.stringify({ connections: 500, endorsements: 25 })]);
    } catch (dbError) {
      console.warn('Failed to store LinkedIn portfolio in PostgreSQL:', dbError);
    }
  }
}

async function seedOnboardingQuests(studentId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  // Get workflow
  const workflowsSnapshot = await db.collection('hiring_workflows').where('studentId', '==', targetStudentId).limit(1).get();
  if (workflowsSnapshot.empty) {
    return;
  }

  const workflowId = workflowsSnapshot.docs[0].id;
  const quests = [
    {
      id: `quest_${Date.now()}_1`,
      workflowId,
      questType: 'module',
      title: 'Company Culture & Values',
      description: 'Learn about our company culture and core values',
      contentUrl: 'https://example.com/culture-module',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      points: 50,
      completed: false,
    },
    {
      id: `quest_${Date.now()}_2`,
      workflowId,
      questType: 'webinar',
      title: 'Team Introduction Webinar',
      description: 'Meet your future team members',
      contentUrl: 'https://example.com/webinar',
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
      points: 30,
      completed: false,
    },
  ];

  for (const quest of quests) {
    await db.collection('onboarding_quests').doc(quest.id).set({
      ...quest,
      createdAt: new Date(),
    }, { merge: true });

    if (pool) {
      try {
        await pool.query(`
          INSERT INTO onboarding_quests (
            id, workflow_id, quest_type, title, description, content_url, due_date, points, created_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO NOTHING
        `, [
          quest.id,
          quest.workflowId,
          quest.questType,
          quest.title,
          quest.description,
          quest.contentUrl,
          quest.dueDate,
          quest.points,
        ]);
      } catch (dbError) {
        console.warn('Failed to store quest in PostgreSQL:', dbError);
      }
    }
  }
}

async function seedResumeVersion(studentId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  const resumeData = {
    id: `resume_${Date.now()}`,
    studentId: targetStudentId,
    versionNumber: 1,
    resumeData: {
      name: 'Arnav Puggal',
      email: 'student@signalbridge.test',
      phone: '+91 9876543210',
      summary: 'Experienced Software Engineer with expertise in React, Node.js, and TypeScript',
      education: [
        {
          degree: 'B.Tech Computer Science',
          college: 'Tech University',
          cgpa: 8.5,
          year: '2024',
        },
      ],
      skills: ['JavaScript', 'React', 'Node.js', 'TypeScript', 'SQL', 'Git'],
      experience: [
        {
          title: 'Software Engineering Intern',
          company: 'TechCorp',
          duration: 'Summer 2023',
          description: 'Built full-stack web applications using React and Node.js',
        },
      ],
      projects: [
        {
          name: 'E-commerce Platform',
          description: 'Full-stack e-commerce application with React and Node.js',
          link: 'https://github.com/arnavpuggal/ecommerce-app',
        },
      ],
    },
    createdAt: new Date(),
  };

  await db.collection('resume_versions').doc(resumeData.id).set(resumeData, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO resume_versions (
          id, student_id, version_number, resume_data, created_at
        )
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO NOTHING
      `, [
        resumeData.id,
        targetStudentId,
        resumeData.versionNumber,
        JSON.stringify(resumeData.resumeData),
      ]);
    } catch (dbError) {
      console.warn('Failed to store resume in PostgreSQL:', dbError);
    }
  }
}

async function seedParsedResume(studentId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  const parsedResume = {
    id: `parsed_resume_${Date.now()}`,
    studentId: targetStudentId,
    version: 1,
    rawText: `ARNAV PUGGAL
Software Engineer
Email: student@signalbridge.test | Phone: +91 9876543210
LinkedIn: linkedin.com/in/arnav-puggal | GitHub: github.com/arnavpuggal

EDUCATION
B.Tech Computer Science
Tech University | CGPA: 8.5/10 | 2020-2024

EXPERIENCE
Software Engineering Intern | TechCorp | Summer 2023
• Built full-stack web applications using React and Node.js
• Developed RESTful APIs and integrated with databases
• Collaborated with team of 5 engineers on production features

SKILLS
Programming: JavaScript, TypeScript, Python, Java
Frameworks: React, Node.js, Express.js
Databases: SQL, MongoDB
Tools: Git, Docker, AWS
Other: Data Structures, Algorithms, System Design

PROJECTS
E-commerce Platform
• Full-stack e-commerce application with React and Node.js
• Implemented payment gateway integration
• GitHub: github.com/arnavpuggal/ecommerce-app

React Dashboard
• Real-time analytics dashboard with interactive charts
• Used React, Chart.js, and WebSocket for live updates
• GitHub: github.com/arnavpuggal/react-dashboard`,
    structuredData: {
      personalInfo: {
        name: 'Arnav Puggal',
        email: 'student@signalbridge.test',
        phone: '+91 9876543210',
        linkedin: 'linkedin.com/in/arnav-puggal',
        github: 'github.com/arnavpuggal',
      },
      education: [
        {
          degree: 'B.Tech',
          institution: 'Tech University',
          field: 'Computer Science',
          startDate: '2020',
          endDate: '2024',
          gpa: 8.5,
        },
      ],
      experience: [
        {
          title: 'Software Engineering Intern',
          company: 'TechCorp',
          startDate: '2023-06',
          endDate: '2023-08',
          description: 'Built full-stack web applications using React and Node.js. Developed RESTful APIs and integrated with databases.',
          technologies: ['React', 'Node.js', 'SQL', 'JavaScript'],
        },
      ],
      skills: [
        {
          category: 'Programming Languages',
          items: ['JavaScript', 'TypeScript', 'Python', 'Java'],
          proficiency: 'advanced',
        },
        {
          category: 'Frameworks',
          items: ['React', 'Node.js', 'Express.js'],
          proficiency: 'advanced',
        },
        {
          category: 'Databases',
          items: ['SQL', 'MongoDB'],
          proficiency: 'intermediate',
        },
        {
          category: 'Tools',
          items: ['Git', 'Docker', 'AWS'],
          proficiency: 'intermediate',
        },
      ],
      projects: [
        {
          name: 'E-commerce Platform',
          description: 'Full-stack e-commerce application with React and Node.js',
          technologies: ['React', 'Node.js', 'SQL'],
          url: 'https://github.com/arnavpuggal/ecommerce-app',
        },
        {
          name: 'React Dashboard',
          description: 'Real-time analytics dashboard with interactive charts',
          technologies: ['React', 'Chart.js', 'WebSocket'],
          url: 'https://github.com/arnavpuggal/react-dashboard',
        },
      ],
    },
    extractedSkills: ['JavaScript', 'React', 'Node.js', 'TypeScript', 'SQL', 'Git', 'Python', 'Data Structures', 'Algorithms'],
    analysis: {
      strengths: [
        'Strong full-stack development experience',
        'Proficient in modern JavaScript frameworks',
        'Good understanding of database systems',
        'Experience with version control and collaboration',
      ],
      weaknesses: [
        'Limited production deployment experience',
        'Could benefit from more system design knowledge',
      ],
      suggestions: [
        'Add more production deployment experience',
        'Consider learning cloud architecture patterns',
        'Build more complex distributed systems projects',
      ],
      overallScore: 0.85,
      completeness: 0.90,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await db.collection('parsed_resumes').doc(parsedResume.id).set(parsedResume, { merge: true });

  if (pool) {
    try {
      await pool.query(`
        INSERT INTO parsed_resumes (
          id, student_id, version, raw_text, structured_data, extracted_skills, analysis, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO NOTHING
      `, [
        parsedResume.id,
        targetStudentId,
        parsedResume.version,
        parsedResume.rawText,
        JSON.stringify(parsedResume.structuredData),
        JSON.stringify(parsedResume.extractedSkills),
        JSON.stringify(parsedResume.analysis),
      ]);
    } catch (dbError) {
      console.warn('Failed to store parsed resume in PostgreSQL:', dbError);
    }
  }
}

async function seedJobPostings(recruiterId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetRecruiterId = recruiterId || DEMO_USER_IDS.recruiter;

  const jobPostings = [
    {
      id: `job_sw_engineer_${Date.now()}`,
      recruiterId: targetRecruiterId,
      roleId: 'role_sw_engineer',
      title: 'Software Engineer - Full Stack',
      description: 'We are looking for a talented Software Engineer to join our team. You will work on building scalable web applications using React and Node.js. The ideal candidate should have strong problem-solving skills and experience with modern JavaScript frameworks.',
      requirements: ['B.Tech in Computer Science or related field', 'Strong knowledge of JavaScript and TypeScript', 'Experience with React and Node.js', 'Understanding of RESTful APIs'],
      preferredSkills: ['SQL', 'Git', 'Docker', 'AWS', 'System Design'],
      companyName: 'TechCorp',
      location: 'Bangalore, India',
      minExperience: 0,
      education: 'B.Tech',
    },
    {
      id: `job_data_scientist_${Date.now()}`,
      recruiterId: targetRecruiterId,
      roleId: 'role_data_scientist',
      title: 'Data Scientist - Machine Learning',
      description: 'Join our data science team to build machine learning models and analyze large datasets. You will work on exciting projects involving predictive analytics and recommendation systems.',
      requirements: ['B.Tech/M.Tech in Computer Science or related field', 'Strong programming skills in Python', 'Understanding of machine learning algorithms', 'Experience with data analysis'],
      preferredSkills: ['SQL', 'Data Structures', 'Algorithms', 'TensorFlow', 'Pandas'],
      companyName: 'DataInc',
      location: 'Hyderabad, India',
      minExperience: 0,
      education: 'B.Tech',
    },
    {
      id: `job_frontend_${Date.now()}`,
      recruiterId: targetRecruiterId,
      roleId: 'role_sw_engineer',
      title: 'Frontend Developer - React',
      description: 'We are seeking a Frontend Developer with expertise in React to build beautiful and responsive user interfaces. You will work closely with designers and backend engineers to deliver exceptional user experiences.',
      requirements: ['B.Tech in Computer Science or related field', 'Strong knowledge of React and JavaScript', 'Experience with modern CSS frameworks', 'Understanding of responsive design'],
      preferredSkills: ['TypeScript', 'Redux', 'Next.js', 'Git', 'UI/UX Design'],
      companyName: 'WebSolutions',
      location: 'Mumbai, India',
      minExperience: 0,
      education: 'B.Tech',
    },
  ];

  const jobIds: string[] = [];

  for (const job of jobPostings) {
    await db.collection('job_postings').doc(job.id).set({
      ...job,
      status: 'approved',
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });

    if (pool) {
      try {
        await pool.query(`
          INSERT INTO job_postings (
            id, recruiter_id, role_id, title, description, status, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, 'approved', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO NOTHING
        `, [
          job.id,
          job.recruiterId,
          job.roleId,
          job.title,
          job.description,
        ]);
      } catch (dbError) {
        console.warn('Failed to store job posting in PostgreSQL:', dbError);
      }
    }

    jobIds.push(job.id);
  }

  return jobIds;
}

async function seedJobMatches(studentId?: string) {
  const db = getFirestore();
  const pool = hasDatabase() ? getPool() : null;
  const targetStudentId = studentId || DEMO_USER_IDS.student;

  // Get all approved job postings
  const jobsSnapshot = await db.collection('job_postings').where('status', '==', 'approved').limit(5).get();
  if (jobsSnapshot.empty) {
    console.warn('No job postings found for matching');
    return;
  }

  const matches = [
    {
      jobPostingId: jobsSnapshot.docs[0].id,
      matchScore: 0.88,
      breakdown: {
        skillMatch: 0.90,
        experienceMatch: 0.85,
        educationMatch: 0.90,
        culturalFit: 0.85,
        overallFit: 0.88,
      },
      strengths: [
        'Strong React and Node.js experience',
        'Internship experience at TechCorp',
        'Good understanding of modern JavaScript ecosystem',
      ],
      gaps: [
        {
          requirement: 'Production deployment experience',
          importance: 'medium',
          suggestion: 'Gain experience deploying applications to cloud platforms',
        },
        {
          requirement: 'System design knowledge',
          importance: 'high',
          suggestion: 'Learn distributed systems and scalability patterns',
        },
      ],
      aiAnalysis: {
        summary: 'Excellent match! Strong alignment with required skills and experience. The candidate demonstrates solid full-stack development capabilities with React and Node.js.',
        whyGoodFit: [
          'Strong React and Node.js experience matches job requirements perfectly',
          'Internship experience at TechCorp shows practical application of skills',
          'Good understanding of modern JavaScript ecosystem',
        ],
        concerns: [
          'Limited production deployment experience',
          'Could benefit from more system design knowledge',
        ],
        improvementPath: 'Focus on building more complex distributed systems and gaining production deployment experience.',
      },
      recommendations: [
        {
          type: 'skill',
          action: 'Learn advanced system design patterns',
          priority: 'medium',
          impact: 'Will improve ability to work on scalable applications',
        },
        {
          type: 'project',
          action: 'Build a microservices-based project',
          priority: 'high',
          impact: 'Demonstrates understanding of distributed systems',
        },
      ],
    },
    {
      jobPostingId: jobsSnapshot.docs[1]?.id || jobsSnapshot.docs[0].id,
      matchScore: 0.72,
      breakdown: {
        skillMatch: 0.70,
        experienceMatch: 0.65,
        educationMatch: 0.85,
        culturalFit: 0.75,
        overallFit: 0.72,
      },
      strengths: [
        'Strong programming skills in Python and JavaScript',
        'Good understanding of data structures and algorithms',
      ],
      gaps: [
        {
          requirement: 'Machine learning project experience',
          importance: 'high',
          suggestion: 'Build ML projects to demonstrate capability',
        },
        {
          requirement: 'ML frameworks (TensorFlow/PyTorch)',
          importance: 'high',
          suggestion: 'Learn TensorFlow or PyTorch through online courses',
        },
      ],
      aiAnalysis: {
        summary: 'Good match with some gaps. Strong programming fundamentals but limited machine learning experience. The candidate has the potential to grow into this role.',
        whyGoodFit: [
          'Strong programming skills in Python and JavaScript',
          'Good understanding of data structures and algorithms',
          'Willingness to learn and adapt',
        ],
        concerns: [
          'Limited machine learning project experience',
          'No specific ML frameworks mentioned',
        ],
        improvementPath: 'Take online courses in machine learning and build ML projects to demonstrate capability.',
      },
      recommendations: [
        {
          type: 'skill',
          action: 'Learn TensorFlow or PyTorch',
          priority: 'high',
          impact: 'Essential for machine learning roles',
        },
        {
          type: 'project',
          action: 'Build a recommendation system or predictive model',
          priority: 'high',
          impact: 'Demonstrates practical ML skills',
        },
      ],
    },
    {
      jobPostingId: jobsSnapshot.docs[2]?.id || jobsSnapshot.docs[0].id,
      matchScore: 0.85,
      breakdown: {
        skillMatch: 0.88,
        experienceMatch: 0.80,
        educationMatch: 0.90,
        culturalFit: 0.82,
        overallFit: 0.85,
      },
      strengths: [
        'Strong React expertise with multiple projects',
        'Good understanding of modern frontend development',
        'Portfolio demonstrates practical skills',
      ],
      gaps: [
        {
          requirement: 'TypeScript experience',
          importance: 'medium',
          suggestion: 'Deepen TypeScript knowledge through projects',
        },
        {
          requirement: 'State management libraries',
          importance: 'low',
          suggestion: 'Learn Redux or Zustand for complex applications',
        },
      ],
      aiAnalysis: {
        summary: 'Very strong match for frontend role. Excellent React skills and good portfolio of projects. The candidate is well-suited for this position.',
        whyGoodFit: [
          'Strong React expertise with multiple projects',
          'Good understanding of modern frontend development',
          'Portfolio demonstrates practical skills',
        ],
        concerns: [
          'Could benefit from more TypeScript experience',
          'Limited experience with state management libraries',
        ],
        improvementPath: 'Focus on TypeScript and advanced React patterns like state management.',
      },
      recommendations: [
        {
          type: 'skill',
          action: 'Deepen TypeScript knowledge',
          priority: 'medium',
          impact: 'TypeScript is increasingly important in frontend development',
        },
        {
          type: 'skill',
          action: 'Learn Redux or Zustand for state management',
          priority: 'low',
          impact: 'Useful for complex frontend applications',
        },
      ],
    },
  ];

  for (const match of matches) {
    const matchId = `match_${targetStudentId}_${match.jobPostingId}_${Date.now()}`;
    
    await db.collection('job_matches').doc(matchId).set({
      id: matchId,
      studentId: targetStudentId,
      jobPostingId: match.jobPostingId,
      matchScore: match.matchScore,
      breakdown: match.breakdown,
      strengths: match.strengths,
      gaps: match.gaps,
      aiAnalysis: match.aiAnalysis,
      recommendations: match.recommendations,
      createdAt: new Date(),
    }, { merge: true });

    if (pool) {
      try {
        await pool.query(`
          INSERT INTO job_matches (
            id, student_id, job_posting_id, match_score, breakdown, strengths, gaps, ai_analysis, recommendations, created_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
          ON CONFLICT (student_id, job_posting_id) DO UPDATE SET
            match_score = $4, breakdown = $5, strengths = $6, gaps = $7, ai_analysis = $8, recommendations = $9
        `, [
          matchId,
          targetStudentId,
          match.jobPostingId,
          match.matchScore,
          JSON.stringify(match.breakdown),
          match.strengths,
          JSON.stringify(match.gaps),
          JSON.stringify(match.aiAnalysis),
          JSON.stringify(match.recommendations),
        ]);
      } catch (dbError) {
        console.warn('Failed to store job match in PostgreSQL:', dbError);
      }
    }
  }
}

export async function seedDemoData(userId?: string, role?: string) {
  try {
    await initializeFirebase();
    await initializeDatabase(); // Attempt to initialize, but don't block if fails
    
    const db = getFirestore();
    const pool = hasDatabase() ? getPool() : null;
    const targetUserId = userId || DEMO_USER_IDS.student;
    const targetRole = role || 'student';
    
    // Ensure user exists and has needsSetup = false (especially for demo student)
    const userRef = db.collection('users').doc(targetUserId);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
      await userRef.set({
        id: targetUserId,
        email: `${targetRole}@signalbridge.test`,
        name: targetRole === 'student' ? 'Arnav Puggal' : targetRole === 'recruiter' ? 'John Recruiter' : 'Placement Coordinator',
        role: targetRole,
        createdAt: new Date(),
        updatedAt: new Date(),
        needsSetup: false, // Mark as not needing setup after seeding
      });
      if (pool) {
        await pool.query(`
          INSERT INTO users (id, email, name, role, created_at, updated_at, needs_setup)
          VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, FALSE)
          ON CONFLICT (id) DO UPDATE SET name = $3, role = $4, needs_setup = FALSE, updated_at = CURRENT_TIMESTAMP
        `, [targetUserId, `${targetRole}@signalbridge.test`, targetRole === 'student' ? 'Arnav Puggal' : targetRole === 'recruiter' ? 'John Recruiter' : 'Placement Coordinator', targetRole]);
      }
    } else {
      // Update existing user to ensure needsSetup is false
      await userRef.update({ needsSetup: false, updatedAt: new Date() });
      if (pool) {
        await pool.query(`UPDATE users SET needs_setup = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [targetUserId]);
      }
    }
    
    if (targetRole === 'student') {
      console.log('💼 Creating roles...');
      await seedRoles();
      
      console.log('🎯 Creating skill evidence for student...');
      await seedStudentSkillEvidence(targetUserId);
      
      console.log('💼 Creating job posting...');
      const jobId = await seedJobPosting();
      
      console.log('💼 Creating additional job postings...');
      await seedJobPostings();
      
      console.log('📝 Creating application and interview...');
      await seedApplication(targetUserId);
      
      console.log('🔗 Creating portfolio integration...');
      await seedPortfolioIntegration(targetUserId);
      
      console.log('📚 Creating onboarding quests...');
      await seedOnboardingQuests(targetUserId);
      
      console.log('📄 Creating resume version...');
      await seedResumeVersion(targetUserId);
      
      console.log('📄 Creating parsed resume...');
      await seedParsedResume(targetUserId);
      
      console.log('🎯 Creating job matches...');
      await seedJobMatches(targetUserId);
    }
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to seed demo data:', error);
    throw error;
  }
}

async function main() {
  try {
    console.log('🌱 Seeding demo user data...');
    
    await seedDemoData();
    
    console.log('\n✅ Demo data seeded successfully!');
    console.log('\n📋 Demo users now have:');
    console.log('   - Skill evidence (9 skills)');
    console.log('   - Active job application');
    console.log('   - Scheduled interview');
    console.log('   - GitHub portfolio integration');
    console.log('   - Onboarding quests');
    console.log('   - Resume version');
    console.log('   - Parsed resume with AI analysis');
    console.log('   - Multiple job postings');
    console.log('   - Job matches with detailed analysis');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to seed demo data:', error);
    process.exit(1);
  }
}

// Only run main if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

