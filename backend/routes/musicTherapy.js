const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const MusicTherapyService = require('../services/musicTherapyService');

const musicTherapyService = new MusicTherapyService();

// Get personalized music therapy recommendations based on user's mood/emotion
router.post('/recommendations', auth, async (req, res) => {
  try {
    const { emotion, intensity = 0.5 } = req.body;
    const userId = req.user.id;

    if (!emotion) {
      return res.status(400).json({ 
        success: false,
        message: 'Emotion is required' 
      });
    }

    const recommendations = await musicTherapyService.getRecommendations(
      userId,
      emotion,
      intensity
    );

    res.json({
      success: true,
      data: recommendations
    });
  } catch (error) {
    console.error('Error getting music therapy recommendations:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get recommendations',
      error: error.message 
    });
  }
});

// Get all available playlists by category
router.get('/playlists', auth, async (req, res) => {
  try {
    const { category } = req.query;
    const playlists = await musicTherapyService.getPlaylists(category);

    res.json({
      success: true,
      data: playlists
    });
  } catch (error) {
    console.error('Error getting playlists:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get playlists',
      error: error.message 
    });
  }
});

// Get a specific playlist by ID or goal
router.get('/playlists/:identifier', auth, async (req, res) => {
  try {
    const { identifier } = req.params;
    const playlist = await musicTherapyService.getPlaylistByIdentifier(identifier);

    if (!playlist) {
      return res.status(404).json({ 
        success: false,
        message: 'Playlist not found' 
      });
    }

    res.json({
      success: true,
      data: playlist
    });
  } catch (error) {
    console.error('Error getting playlist:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get playlist',
      error: error.message 
    });
  }
});

// Get binaural beats recommendations
router.get('/binaural-beats', auth, async (req, res) => {
  try {
    const { waveType } = req.query;
    const binauralBeats = await musicTherapyService.getBinauralBeats(waveType);

    res.json({
      success: true,
      data: binauralBeats
    });
  } catch (error) {
    console.error('Error getting binaural beats:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get binaural beats',
      error: error.message 
    });
  }
});

// Get guided meditation tracks
router.get('/guided-meditations', auth, async (req, res) => {
  try {
    const { purpose } = req.query;
    const meditations = await musicTherapyService.getGuidedMeditations(purpose);

    res.json({
      success: true,
      data: meditations
    });
  } catch (error) {
    console.error('Error getting guided meditations:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get guided meditations',
      error: error.message 
    });
  }
});

// Get AI-curated daily mix based on user's recent mood patterns
router.get('/daily-mix', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const dailyMix = await musicTherapyService.generateDailyMix(userId);

    res.json({
      success: true,
      data: dailyMix
    });
  } catch (error) {
    console.error('Error generating daily mix:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to generate daily mix',
      error: error.message 
    });
  }
});

// Track music therapy session (for analytics)
router.post('/sessions/track', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { playlistId, trackId, duration, completed } = req.body;

    const session = await musicTherapyService.trackSession(userId, {
      playlistId,
      trackId,
      duration,
      completed,
      timestamp: new Date()
    });

    res.json({
      success: true,
      message: 'Session tracked successfully',
      data: session
    });
  } catch (error) {
    console.error('Error tracking session:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to track session',
      error: error.message 
    });
  }
});

// Get user's music therapy history
router.get('/sessions/history', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 10, skip = 0 } = req.query;

    const history = await musicTherapyService.getSessionHistory(
      userId, 
      parseInt(limit), 
      parseInt(skip)
    );

    res.json({
      success: true,
      data: history
    });
  } catch (error) {
    console.error('Error getting session history:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to get session history',
      error: error.message 
    });
  }
});

module.exports = router;
