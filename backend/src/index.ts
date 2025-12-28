/**
 * SignalBridge Backend Server
 * Main entry point for Express API server
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initializeFirebase } from './config/firebase.js';
import { initializeDatabase } from './config/database.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authMiddleware } from './middleware/auth.js';

// Routes
import authRoutes from './routes/auth.js';
import studentsRoutes from './routes/students.js';
import recruitersRoutes from './routes/recruiters.js';
import placementRoutes from './routes/placement.js';
import signalsRoutes from './routes/signals.js';
import agentsRoutes from './routes/agents.js';
import governanceRoutes from './routes/governance.js';
import careerLedgerRoutes from './routes/careerLedger.js';
import hiringWorkflowRoutes from './routes/hiringWorkflow.js';
import trustRoutes from './routes/trust.js';
import policySimulatorRoutes from './routes/policySimulator.js';
import truthInJobRoutes from './routes/truthInJob.js';
import feedbackRoutes from './routes/feedback.js';
import portfolioRoutes from './routes/portfolio.js';
import onboardingRoutes from './routes/onboarding.js';
import automationRoutes from './routes/automation.js';
import videoInterviewRoutes from './routes/videoInterview.js';
import seedRoutes from './routes/seed.js';
import matchingRoutes from './routes/matching.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Public routes (auth routes handle their own authentication)
app.use('/api/auth', authRoutes);
app.use('/api/seed', seedRoutes); // Seed routes (for demo data)

// Protected routes
app.use('/api/students', authMiddleware, studentsRoutes);
app.use('/api/recruiters', authMiddleware, recruitersRoutes);
app.use('/api/placement', authMiddleware, placementRoutes);
app.use('/api/signals', authMiddleware, signalsRoutes);
app.use('/api/agents', authMiddleware, agentsRoutes);
app.use('/api/governance', authMiddleware, governanceRoutes);
app.use('/api/career-ledger', authMiddleware, careerLedgerRoutes);
app.use('/api/hiring-workflows', authMiddleware, hiringWorkflowRoutes);
app.use('/api/trust', authMiddleware, trustRoutes);
app.use('/api/policy-simulator', authMiddleware, policySimulatorRoutes);
app.use('/api/truth-in-job', authMiddleware, truthInJobRoutes);
app.use('/api/feedback', authMiddleware, feedbackRoutes);
app.use('/api/portfolio', authMiddleware, portfolioRoutes);
app.use('/api/onboarding', authMiddleware, onboardingRoutes);
app.use('/api/automation', authMiddleware, automationRoutes);
app.use('/api/video-interviews', authMiddleware, videoInterviewRoutes);
app.use('/api/matching', authMiddleware, matchingRoutes);

// Error handling
app.use(errorHandler);

// Initialize services and start server
async function startServer() {
  try {
    await initializeFirebase();
    
    // Try to initialize database, but don't fail if it doesn't work
    try {
      await initializeDatabase();
    } catch (dbError) {
      console.warn('⚠️  Database initialization failed, continuing without database...');
    }
    
    app.listen(PORT, () => {
      console.log(`🚀 SignalBridge backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

