# SignalBridge Quick Start Guide

## Prerequisites Checklist

- [ ] Node.js 18+ installed
- [ ] PostgreSQL 14+ installed and running
- [ ] Firebase project created
- [ ] Gemini API key obtained

## Setup Steps

### 1. Install Dependencies

```bash
# Root
npm install

# Backend
cd backend && npm install && cd ..

# Frontend  
cd frontend && npm install && cd ..

# Agents
cd agents && npm install && cd ..
```

### 2. Database Setup

```bash
# Create PostgreSQL database
createdb signalbridge

# Database tables will be auto-created on first backend run
```

### 3. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable Firestore Database
4. Enable Authentication → Sign-in methods → Enable Google & GitHub
5. Go to Project Settings → Service Accounts → Generate new private key
6. Copy the JSON content to `backend/.env` as `FIREBASE_SERVICE_ACCOUNT`
7. Go to Project Settings → General → Copy Web App config to `frontend/.env.local`

### 4. Environment Variables

**backend/.env:**
```env
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/signalbridge
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}
GEMINI_API_KEY=your-key
FRONTEND_URL=http://localhost:3000
```

**frontend/.env.local:**
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_FIREBASE_API_KEY=your-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-id
```

### 5. Deploy Firebase Rules

```bash
# Install Firebase CLI if needed
npm install -g firebase-tools

# Login
firebase login

# Initialize (if not done)
firebase init firestore

# Deploy rules
firebase deploy --only firestore:rules
```

### 6. Seed Database (Optional)

```bash
cd backend
npm run build
node dist/scripts/seed.js
```

### 7. Run Application

**Development:**
```bash
# From root directory
npm run dev

# Or separately:
# Terminal 1
cd backend && npm run dev

# Terminal 2  
cd frontend && npm run dev
```

**Production:**
```bash
npm run build

# Backend
cd backend && npm start

# Frontend
cd frontend && npm start
```

## Access Points

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health

## First Login

1. Navigate to http://localhost:3000
2. Click "Continue with Google" or "Continue with GitHub"
3. Complete profile setup (role, college/company info)
4. You'll be redirected to your role-specific dashboard

## Testing the System

### As a Student:
1. Add skill evidence via API or dashboard
2. View readiness trajectory
3. See skill decay visualization
4. Check failure-recovery patterns

### As a Recruiter:
1. Create a role with required skills
2. Search candidates by capability
3. Run counterfactual simulations
4. View bias metrics

### As Placement Cell:
1. View cohort readiness heatmaps
2. Check early warning alerts
3. Analyze training ROI

## Troubleshooting

**Database connection error:**
- Check PostgreSQL is running: `pg_isready`
- Verify DATABASE_URL in backend/.env

**Firebase auth error:**
- Verify Firebase config in frontend/.env.local
- Check Firebase Authentication is enabled

**API errors:**
- Check backend logs for details
- Verify all environment variables are set
- Ensure Firebase service account JSON is valid

**Agent execution fails:**
- Verify GEMINI_API_KEY is set
- Check agent logs in Firestore `agent_executions` collection

## Next Steps

- Review the full [README.md](./README.md) for detailed documentation
- Explore API endpoints at http://localhost:3001
- Check Firestore console for real-time data
- Review agent executions in Firestore

---

**Need help?** Check the main README.md for comprehensive documentation.

