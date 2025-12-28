# Quick Start - Sample Credentials

## 🚀 How to Use Sample Credentials

Since the database setup may vary, here's the easiest way to get started:

### Option 1: Use These Emails with Google/GitHub Login

When you sign in with Google or GitHub, use these emails:

#### 👨‍🎓 STUDENT
- **Email:** `student@signalbridge.test` (or any email ending in `@signalbridge.test`)
- **Name:** Arnav Puggal
- **Role:** Student

#### 👔 RECRUITER  
- **Email:** `recruiter@signalbridge.test` (or any email with "recruiter" in it)
- **Name:** John Recruiter
- **Role:** Recruiter

#### 🏫 PLACEMENT CELL
- **Email:** `placement@signalbridge.test` (or any email with "placement" in it)
- **Name:** Placement Coordinator
- **Role:** Placement Cell

### Option 2: Manual Data Creation

The system will automatically create user profiles when you sign in. The backend will match your email and create the appropriate role.

## 📝 What Gets Created Automatically

When you sign in as a student with `student@signalbridge.test`:

1. **User Profile** - Created automatically
2. **Skill Evidence** - Will be empty initially (you can add skills)
3. **Applications** - Will be empty initially
4. **Interviews** - Will be empty initially

## 🎯 To Get Full Sample Data

1. **Set up PostgreSQL** (optional but recommended):
   ```bash
   # Create database
   createdb signalbridge
   
   # Update backend/.env with DATABASE_URL
   DATABASE_URL=postgresql://postgres:password@localhost:5432/signalbridge
   ```

2. **Set up Firebase** (required):
   - Add Firebase credentials to `backend/.env`
   - Or use Firebase emulator

3. **Run seed script**:
   ```bash
   cd backend
   npm run create-samples
   ```

## 💡 Quick Test Without Database

You can still test the platform:

1. Sign in with Google/GitHub
2. Select your role (Student/Recruiter/Placement Cell)
3. Enter role-specific data (college name, company name, etc.)
4. The system will create your profile
5. Start using the platform!

The dashboard will show "No data available" initially, but you can:
- Add skill evidence
- Create job postings (recruiter)
- Search candidates (recruiter)
- View analytics (placement cell)

## 🔧 Current Status

The student dashboard now includes:
- ✅ Skill Signals section
- ✅ Readiness Scores
- ✅ Applications section
- ✅ Interviews section  
- ✅ Portfolio Integrations section
- ✅ Onboarding Quests section

All sections will show "No data" messages when empty, which is expected for new users.

## 📧 Email Matching

The backend matches users by email. If you sign in with:
- An email containing "student" → Creates student profile
- An email containing "recruiter" → Creates recruiter profile  
- An email containing "placement" → Creates placement cell profile

Or you can manually select the role during sign-in.

---

**Note:** The platform works even without PostgreSQL or Firestore fully configured. User profiles are created on first sign-in, and you can start using features immediately!

