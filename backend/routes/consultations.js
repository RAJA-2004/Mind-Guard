const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

// Import the unified Appointment model
const Appointment = require('../models/Appointment');
const meetingService = require('../services/meetingService');

// Get ExtraDetailsPatients model
const ExtraDetailsPatients = mongoose.models.extradetailspatients;

// @route   GET /api/consultations/upcoming/:userId
// @desc    Get upcoming consultations for a user (patient)
// @access  Public
router.get('/upcoming/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    console.log(`GET /api/consultations/upcoming/${userId}`);

    if (!userId) {
      return res.status(400).json({
        success: false,
        msg: 'User ID is required'
      });
    }

    // Convert to ObjectId
    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Find all appointments for this patient with pending or confirmed status
    const appointments = await Appointment.find({
      patientId: userObjectId,
      status: { $in: ['pending', 'confirmed'] }
    }).sort({ appointmentDate: -1, createdAt: -1 });

    // Auto-complete past meetings
    const now = new Date();
    for (const appointment of appointments) {
      if (appointment.appointmentDate && appointment.status === 'confirmed') {
        const appointmentDateTime = new Date(appointment.appointmentDate);
        if (appointmentDateTime < now) {
          appointment.status = 'completed';
          await appointment.save();
        }
      }
    }

    // Re-fetch appointments after auto-completion
    const updatedAppointments = await Appointment.find({
      patientId: userObjectId,
      status: { $in: ['pending', 'confirmed'] }
    }).sort({ appointmentDate: -1, createdAt: -1 });

    console.log(`Found ${updatedAppointments.length} appointments for patient ${userId}`);

    // Map appointments to consultation format
    const consultations = updatedAppointments.map(appointment => ({
      id: appointment._id,
      doctor: appointment.doctorName,
      specialty: appointment.doctorSpecialty,
      date: appointment.formattedDate,
      time: appointment.formattedTime,
      type: appointment.type || 'virtual',
      status: appointment.status,
      notes: appointment.notes,
      appointmentDate: appointment.appointmentDate,
      meetingLink: appointment.meetingLink
    }));

    // Return consultations
    res.json({
      success: true,
      appointments: consultations
    });
  } catch (err) {
    console.error('Error fetching upcoming consultations:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   GET /api/consultations/doctor/:doctorId
// @desc    Get all consultations for a doctor
// @access  Private
router.get('/doctor/:doctorId', auth, async (req, res) => {
  try {
    const doctorId = req.params.doctorId;
    console.log('Looking up consultations for doctor ID:', doctorId);

    // Convert to ObjectId
    const doctorObjectId = mongoose.Types.ObjectId(doctorId);

    // Get all appointments for this doctor using the unified model
    const appointments = await Appointment.find({ doctorId: doctorObjectId })
      .sort({ appointmentDate: -1, createdAt: -1 });

    // Auto-complete past meetings
    const now = new Date();
    for (const appointment of appointments) {
      if (appointment.appointmentDate && appointment.status === 'confirmed') {
        const appointmentDateTime = new Date(appointment.appointmentDate);
        if (appointmentDateTime < now) {
          appointment.status = 'completed';
          await appointment.save();
        }
      }
    }

    // Re-fetch appointments after auto-completion
    const updatedAppointments = await Appointment.find({ doctorId: doctorObjectId })
      .sort({ appointmentDate: -1, createdAt: -1 });

    console.log(`Found ${updatedAppointments.length} consultations for doctor ${doctorId}`);

    res.json({
      success: true,
      data: updatedAppointments
    });
  } catch (err) {
    console.error('Error fetching doctor consultations:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PUT /api/consultations/:id/approve
// @desc    Approve consultation and schedule with meeting link
// @access  Private (Doctor only)
router.put('/:id/approve', async (req, res) => {
  try {
    const consultationId = req.params.id;
    const { appointmentDate, appointmentTime, doctorEmail, notes } = req.body;

    console.log('Approving consultation:', consultationId);
    console.log('Request body:', req.body);

    // Validate required fields
    if (!appointmentDate || !appointmentTime) {
      return res.status(400).json({
        success: false,
        msg: 'Appointment date and time are required'
      });
    }

    // Find the appointment/consultation
    const appointment = await Appointment.findById(consultationId);

    if (!appointment) {
      console.log('Appointment not found:', consultationId);
      return res.status(404).json({
        success: false,
        msg: 'Consultation not found'
      });
    }

    console.log('Found appointment:', appointment._id, 'for doctor:', appointment.doctorId);

    // Parse the date and time
    const [hours, minutes] = appointmentTime.split(':');
    const appointmentDateTime = new Date(appointmentDate);
    appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    // Use static Google Meet link for all meetings
    const meetingLink = 'https://meet.google.com/wzy-vvuv-nkp';
    const provider = 'google-meet';

    // Update appointment
    appointment.status = 'confirmed';
    appointment.appointmentDate = appointmentDateTime;
    appointment.appointmentTime = appointmentTime;
    appointment.meetingLink = meetingLink;
    appointment.meetingProvider = provider;
    if (notes) appointment.doctorNotes = notes;

    await appointment.save();

    console.log('Consultation approved successfully:', {
      id: appointment._id,
      meetingLink,
      provider,
      dateTime: appointmentDateTime
    });

    res.json({
      success: true,
      msg: 'Consultation approved and scheduled successfully',
      data: appointment
    });
  } catch (err) {
    console.error('Error approving consultation:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PUT /api/consultations/:id/reject
// @desc    Reject consultation request
// @access  Private (Doctor only)
router.put('/:id/reject', async (req, res) => {
  try {
    const consultationId = req.params.id;
    const { reason } = req.body;

    console.log('Rejecting consultation:', consultationId);

    const appointment = await Appointment.findById(consultationId);

    if (!appointment) {
      console.log('Appointment not found:', consultationId);
      return res.status(404).json({
        success: false,
        msg: 'Consultation not found'
      });
    }

    console.log('Rejecting appointment:', appointment._id);

    appointment.status = 'rejected';
    if (reason) appointment.doctorNotes = reason;

    await appointment.save();

    res.json({
      success: true,
      msg: 'Consultation rejected',
      data: appointment
    });
  } catch (err) {
    console.error('Error rejecting consultation:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PUT /api/consultations/:id/reschedule
// @desc    Reschedule consultation with new meeting link
// @access  Private (Doctor only)
router.put('/:id/reschedule', async (req, res) => {
  try {
    const consultationId = req.params.id;
    const { appointmentDate, appointmentTime, doctorEmail, notes } = req.body;

    console.log('Rescheduling consultation:', consultationId);

    if (!appointmentDate || !appointmentTime) {
      return res.status(400).json({
        success: false,
        msg: 'Appointment date and time are required'
      });
    }

    const appointment = await Appointment.findById(consultationId);

    if (!appointment) {
      console.log('Appointment not found:', consultationId);
      return res.status(404).json({
        success: false,
        msg: 'Consultation not found'
      });
    }

    console.log('Rescheduling appointment:', appointment._id);

    // Parse the date and time
    const [hours, minutes] = appointmentTime.split(':');
    const appointmentDateTime = new Date(appointmentDate);
    appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    // Use static Google Meet link for all meetings
    const meetingLink = 'https://meet.google.com/wzy-vvuv-nkp';
    const provider = 'google-meet';

    // Update appointment
    appointment.appointmentDate = appointmentDateTime;
    appointment.appointmentTime = appointmentTime;
    appointment.meetingLink = meetingLink;
    appointment.meetingProvider = provider;
    if (notes) appointment.doctorNotes = notes;

    await appointment.save();

    res.json({
      success: true,
      msg: 'Consultation rescheduled successfully',
      data: appointment
    });
  } catch (err) {
    console.error('Error rescheduling consultation:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

module.exports = router; 