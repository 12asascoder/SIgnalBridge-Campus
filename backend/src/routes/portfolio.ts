/**
 * Portfolio Integration Routes
 * GitHub, Behance, Kaggle, LeetCode sync
 */

import { Router } from 'express';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.js';
import {
  connectPortfolio,
  syncPortfolioData,
  getStudentPortfolios,
} from '../services/portfolioIntegration.js';

const router = Router();

/**
 * Connect portfolio platform
 * POST /api/portfolio/connect
 */
router.post('/connect', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { platform, username, accessToken } = req.body;

    if (!platform || !username) {
      return res.status(400).json({ error: 'platform and username are required' });
    }

    // Validate platform
    const validPlatforms = ['github', 'behance', 'kaggle', 'leetcode', 'portfolio_website', 'linkedin'];
    if (!validPlatforms.includes(platform)) {
      return res.status(400).json({ error: `Invalid platform. Must be one of: ${validPlatforms.join(', ')}` });
    }

    const integration = await connectPortfolio({
      studentId: req.user.id,
      platform,
      username,
      accessToken,
    });

    res.json({ integration });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Sync portfolio data
 * POST /api/portfolio/:integrationId/sync
 */
router.post('/:integrationId/sync', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { integrationId } = req.params;
    
    // Get integration details
    const { getPortfolioIntegration } = await import('../services/portfolioIntegration.js');
    const integration = await getPortfolioIntegration(integrationId);

    if (!integration || integration.studentId !== req.user.id) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    await syncPortfolioData(integrationId, integration.platform, integration.username, integration.accessToken);
    res.json({ success: true, message: 'Portfolio synced successfully' });
  } catch (error: any) {
    next(error);
  }
});

/**
 * Get student portfolios
 * GET /api/portfolio
 */
router.get('/', requireRole('student'), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const portfolios = await getStudentPortfolios(req.user.id);
    res.json({ portfolios });
  } catch (error: any) {
    next(error);
  }
});

export default router;

