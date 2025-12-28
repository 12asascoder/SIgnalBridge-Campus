/**
 * SignalBridge AI Agents
 * Autonomous agents for signal processing and analysis
 */

import { initializeFirebase } from './config/firebase.js';
import { SkillDecayAgent } from './agents/skillDecay.js';
import { FailureAnalysisAgent } from './agents/failureAnalysis.js';
import { HiringBiasSimulationAgent } from './agents/hiringBias.js';
import { PlacementRiskForecastAgent } from './agents/placementRisk.js';

// Initialize on startup
initializeFirebase().then(() => {
  console.log('✅ Agents initialized');
}).catch(error => {
  console.error('❌ Failed to initialize agents:', error);
  process.exit(1);
});

export {
  SkillDecayAgent,
  FailureAnalysisAgent,
  HiringBiasSimulationAgent,
  PlacementRiskForecastAgent,
};

