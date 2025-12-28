# Sample Credentials for SignalBridge

## 🎯 Quick Start

After running the seed script (`npm run create-samples` in the backend directory), use these credentials with Google/GitHub login:

## 👨‍🎓 STUDENT CREDENTIALS

**Email:** `student@signalbridge.test`  
**Name:** Arnav Puggal  
**Role:** Student  
**College:** Tech University  
**CGPA:** 8.5  
**Department:** Computer Science  
**Batch:** 2024

### Student Features Available:
- ✅ Skill Signals Dashboard
- ✅ Role Readiness Scores (Software Engineer, Data Scientist, DevOps)
- ✅ Readiness Trajectory Charts
- ✅ Failure Recovery Analysis
- ✅ Active Applications
- ✅ Upcoming Interviews
- ✅ Portfolio Integrations (GitHub)
- ✅ Onboarding Quests
- ✅ Skill Evidence Tracking

---

## 👔 RECRUITER CREDENTIALS

**Email:** `recruiter@signalbridge.test`  
**Name:** John Recruiter  
**Role:** Recruiter  
**Company:** TechCorp

### Recruiter Features Available:
- ✅ Candidate Search & Filtering
- ✅ Skill-Based Dynamic Filtering
- ✅ Counterfactual Hiring Simulations
- ✅ Interview Scheduling
- ✅ Video Interview Sessions
- ✅ Interview Scorecards
- ✅ Offer Management
- ✅ Bulk Operations
- ✅ Truth-in-Job Engine (Salary Calculator, Alumni Map)
- ✅ Job Posting Creation

---

## 🏫 PLACEMENT CELL CREDENTIALS

**Email:** `placement@signalbridge.test`  
**Name:** Placement Coordinator  
**Role:** Placement Cell  
**College:** Tech University

### Placement Cell Features Available:
- ✅ Cohort Readiness Analytics
- ✅ Early Warning System
- ✅ Training ROI Analysis
- ✅ Job Approval Queue
- ✅ Policy Management
- ✅ Agent Governance
- ✅ Policy Simulator
- ✅ Join Any Interview (Observer Mode)
- ✅ University Governance
- ✅ Recruiter Access Control

---

## 📝 How to Use

1. **Run the seed script:**
   ```bash
   cd backend
   npm run create-samples
   ```

2. **Sign in with Google/GitHub:**
   - Go to `/login`
   - Select your role (Student/Recruiter/Placement Cell)
   - Use the email from above
   - Sign in with Google or GitHub
   - The backend will match your email and load the sample data

3. **Note:** The email matching happens automatically. If you sign in with a Google/GitHub account that has the same email as the sample users, the system will load the corresponding sample data.

---

## 🔧 Creating Your Own Sample Data

If you want to create additional sample users or modify existing ones, edit:
- `backend/src/scripts/createSampleUsers.ts`

Then run:
```bash
cd backend
npm run create-samples
```

---

## 📊 Sample Data Includes

### For Student:
- 9 skills with evidence (JavaScript, React, Node.js, TypeScript, SQL, Git, Python, Data Structures, Algorithms)
- 2-4 evidence points per skill
- 1 active application
- 1 scheduled interview
- 1 GitHub portfolio integration
- Role readiness scores for 3 roles

### For Recruiter:
- 3 job roles (Software Engineer, Data Scientist, DevOps Engineer)
- 1 active job posting
- Access to candidate search

### For Placement Cell:
- University setup
- Access to all student data
- Policy management tools

---

## ⚠️ Important Notes

1. **Email Matching:** The system matches users by email. Make sure your Google/GitHub account email matches the sample email.

2. **Firebase Auth:** You need to sign in through Firebase Auth (Google/GitHub). The backend then matches the email to load sample data.

3. **Database Required:** Sample data is stored in PostgreSQL. Make sure your database is running and connected.

4. **Firestore Fallback:** If PostgreSQL is not available, the system will use Firestore as a fallback, but some features may not work.

---

## 🚀 Next Steps

1. Run the seed script
2. Start the backend: `cd backend && npm run dev`
3. Start the frontend: `cd frontend && npm run dev`
4. Go to `http://localhost:3000/login`
5. Sign in with Google/GitHub using one of the sample emails above
6. Enjoy exploring all the features!

