const express = require('express');
const router = express.Router();

const adminAuth = require('../middleware/adminAuth');
const doctorAuth = require('../middleware/doctorAuth');

const { getGlobalAnalytics, getDoctorAnalytics } = require('../services/analyticsService');

/**
 * Admin analytics — aggregates across EVERY patient in the system.
 * Mounted at /api/analytics/admin (see server.js).
 */
router.get('/admin', adminAuth, async (req, res) => {
  try {
    const data = await getGlobalAnalytics();
    res.json({ success: true, data });
  } catch (err) {
    console.error('[analytics/admin]', err);
    res.status(500).json({ success: false, msg: 'Failed to load analytics', error: err.message });
  }
});

/**
 * Doctor analytics — same payload shape, but filtered to the calling
 * doctor's registered patients.
 * Mounted at /api/analytics/doctor.
 */
router.get('/doctor', doctorAuth, async (req, res) => {
  try {
    const doctorId = req.doctorId || req.user?.id;
    if (!doctorId) {
      return res.status(401).json({ success: false, msg: 'Doctor identity missing on token' });
    }
    const data = await getDoctorAnalytics(doctorId);
    res.json({ success: true, data });
  } catch (err) {
    console.error('[analytics/doctor]', err);
    res.status(500).json({ success: false, msg: 'Failed to load analytics', error: err.message });
  }
});

module.exports = router;
