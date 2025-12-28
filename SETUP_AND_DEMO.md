# Setup Page & Demo Data Seeding

## ✅ Features Implemented

### 1. **Profile Setup Page** (`/setup`)
- **Resume Upload**: PDF upload with preview
- **Social Links Integration**:
  - GitHub
  - LinkedIn
  - Portfolio Website
  - LeetCode
  - Kaggle
- **Two-Step Process**: Resume → Social Links
- **Auto-redirect**: New students are redirected to setup page

### 2. **Demo Data Seeding**
- **Automatic Seeding**: Demo users get full data on login
- **Manual Seeding**: Run `npm run seed-demo` in backend
- **API Endpoint**: `POST /api/seed/demo` for programmatic seeding

### 3. **Enhanced Dashboards**
All dashboards now show:
- **Student Dashboard**:
  - Skill Signals (with evidence counts)
  - Role Readiness Scores
  - Readiness Trajectory Charts
  - Failure Recovery Analysis
  - Active Applications
  - Upcoming Interviews
  - Portfolio Integrations
  - Onboarding Quests

- **Recruiter Dashboard**:
  - Candidate Search
  - Job Postings
  - Interview Management
  - Offer Management
  - All industry features

- **Placement Cell Dashboard**:
  - Cohort Analytics
  - Job Approval Queue
  - Policy Management
  - Agent Governance

## 🚀 How It Works

### For Demo Users:
1. Click "Quick Demo Login" on login page
2. Select role (Student/Recruiter/Placement Cell)
3. System automatically:
   - Creates user profile
   - Seeds demo data (skills, applications, interviews, etc.)
   - Redirects to dashboard with full data

### For New Users:
1. Sign in with Google/GitHub
2. Select role and enter role-specific data
3. **Students**: Redirected to `/setup` page
4. **Setup Page**:
   - Step 1: Upload resume (PDF)
   - Step 2: Add social links (GitHub, LinkedIn, etc.)
5. After setup, redirected to dashboard
6. Dashboard shows all features (initially empty, can add data)

## 📋 Demo Data Includes

### Student Demo (`demo_student_1`):
- ✅ 9 skills with evidence (JavaScript, React, Node.js, TypeScript, SQL, Git, Python, Data Structures, Algorithms)
- ✅ 2-4 evidence points per skill
- ✅ 1 active job application
- ✅ 1 scheduled interview
- ✅ 1 GitHub portfolio integration
- ✅ 2 onboarding quests
- ✅ 1 resume version

### Recruiter Demo (`demo_recruiter_1`):
- ✅ 3 job roles created
- ✅ 1 active job posting
- ✅ Access to all recruiter features

### Placement Cell Demo (`demo_placement_1`):
- ✅ University setup
- ✅ Access to all placement cell features

## 🔧 API Endpoints

### Resume Upload
```
POST /api/students/resume
Body: { resumeData: {...} }
```

### Portfolio Integration
```
POST /api/portfolio/connect
Body: { platform: 'github', username: '...' }
```

### Seed Demo Data
```
POST /api/seed/demo
Body: { userId: '...', role: 'student' }
```

## 📝 Setup Page Flow

1. **User signs in** → System checks if setup needed
2. **If `needsSetup === true`** → Redirect to `/setup`
3. **Setup Page**:
   - Step 1: Upload resume (required)
   - Step 2: Add social links (optional but recommended)
4. **After completion** → Redirect to dashboard
5. **Dashboard** shows all features with user's data

## 🎯 Quick Start

1. **Run seed script** (optional, for demo users):
   ```bash
   cd backend
   npm run seed-demo
   ```

2. **Start servers**:
   ```bash
   # Backend
   cd backend && npm run dev
   
   # Frontend
   cd frontend && npm run dev
   ```

3. **Test**:
   - Go to `http://localhost:3000/login`
   - Click "Quick Demo Login"
   - Select "Student Demo"
   - See full dashboard with all data!

## ✨ Features

- ✅ Resume upload with preview
- ✅ Multiple social platform integration
- ✅ Automatic demo data seeding
- ✅ Setup flow for new users
- ✅ Full dashboard with all features
- ✅ Works with or without database

---

**Note**: Demo users get data automatically. New users will see empty dashboards initially and can add data through the platform.

