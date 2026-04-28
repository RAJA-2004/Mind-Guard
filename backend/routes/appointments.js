const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const doctorAuth = require('../middleware/doctorAuth');

// Import the unified Appointment model
const Appointment = require('../models/Appointment');
const meetingService = require('../services/meetingService');

// @route   POST /api/appointments
// @desc    Create a new appointment request
// @access  Public (can be restricted with auth middleware if needed)
router.post('/', async (req, res) => {
  try {
    console.log('POST /api/appointments - Request received');
    console.log('Request body:', req.body);

    const {
      doctorId,
      patientId,
      patientName,
      patientEmail,
      patientAge,
      patientGender,
      medicalHistory,
      currentMedications,
      allergies,
      symptoms,
      mentalHealthConcern,
      hasCompletedQuestionnaire,
      appointmentDate,
      appointmentTime,
      type,
      notes,
      doctorName,
      doctorSpecialty
    } = req.body;

    // Validation
    if (!doctorId) {
      console.error('Missing doctorId');
      return res.status(400).json({
        success: false,
        msg: 'doctorId is required'
      });
    }

    if (!patientName || !patientEmail || !patientAge || !patientGender) {
      console.error('Missing required patient fields');
      return res.status(400).json({
        success: false,
        msg: 'Patient name, email, age, and gender are required'
      });
    }

    if (!doctorName || !doctorSpecialty) {
      console.error('Missing required doctor fields');
      return res.status(400).json({
        success: false,
        msg: 'Doctor name and specialty are required'
      });
    }

    // Convert IDs to ObjectId format
    const doctorObjectId = new mongoose.Types.ObjectId(doctorId);
    const patientObjectId = patientId ? new mongoose.Types.ObjectId(patientId) : null;

    console.log('Creating unified appointment document');
    const appointment = new Appointment({
      // Doctor info
      doctorId: doctorObjectId,
      doctorName,
      doctorSpecialty,

      // Patient info
      patientId: patientObjectId,
      patientName,
      patientEmail,
      patientAge,
      patientGender,

      // Medical info
      medicalHistory: medicalHistory || '',
      currentMedications: Array.isArray(currentMedications) ? currentMedications : [],
      allergies: Array.isArray(allergies) ? allergies : [],
      symptoms: symptoms || mentalHealthConcern || '',
      mentalHealthConcern: mentalHealthConcern || '',
      hasCompletedQuestionnaire: hasCompletedQuestionnaire || false,

      // Appointment details
      appointmentDate: appointmentDate ? new Date(appointmentDate) : null,
      appointmentTime: appointmentTime || '',
      type: type || 'virtual',
      notes: notes || '',

      // Status
      status: 'pending',

      // Source tracking
      source: 'patient_registration'
    });

    console.log('Saving unified appointment document');
    const savedAppointment = await appointment.save();
    console.log('Appointment saved successfully:', savedAppointment._id);

    console.log('Appointment creation successful');
    res.status(201).json({
      success: true,
      msg: 'Appointment request created successfully',
      appointment: savedAppointment
    });
  } catch (err) {
    console.error('Error creating appointment:', err);
    console.error('Error details:', err.message);
    if (err.name === 'ValidationError') {
      console.error('Validation error details:', err.errors);
    }
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   GET /api/appointments/doctor/:doctorId
// @desc    Get all appointments for a specific doctor
// @access  Private (doctor only)
router.get('/doctor/:doctorId', doctorAuth, async (req, res) => {
  try {
    const doctorId = req.params.doctorId;
    console.log(`Getting appointments for doctorId: ${doctorId}`);
    console.log('Authenticated doctor ID:', req.user.id);

    // Check if the authenticated user is the doctor
    if (req.user.id !== doctorId) {
      console.log('Authorization failed: doctor IDs do not match');
      return res.status(403).json({
        success: false,
        msg: 'Not authorized to view these appointments'
      });
    }

    // Convert to ObjectId
    const doctorObjectId = new mongoose.Types.ObjectId(doctorId);

    // Get all appointments for this doctor using the unified model
    const appointments = await Appointment.find({ doctorId: doctorObjectId })
      .sort({ createdAt: -1, appointmentDate: -1 });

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
      .sort({ createdAt: -1, appointmentDate: -1 });

    console.log(`Found ${updatedAppointments.length} appointments for doctor`);

    res.json({
      success: true,
      data: updatedAppointments,
      count: updatedAppointments.length
    });
  } catch (err) {
    console.error('Error fetching doctor appointments:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   GET /api/appointments/patient/:patientId
// @desc    Get all appointments for a specific patient
// @access  Private (patient only)
router.get('/patient/:patientId', auth, async (req, res) => {
  try {
    const patientId = req.params.patientId;
    console.log(`Getting appointments for patientId: ${patientId}`);
    console.log('Authenticated user ID:', req.user.id);

    // Check if the authenticated user is the patient
    if (req.user.id !== patientId) {
      console.log('Authorization failed: patient IDs do not match');
      return res.status(403).json({
        success: false,
        msg: 'Not authorized to view these appointments'
      });
    }

    const patientObjectId = new mongoose.Types.ObjectId(patientId);

    const appointments = await Appointment.find({ patientId: patientObjectId })
      .sort({ createdAt: -1, appointmentDate: -1 });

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
    const updatedAppointments = await Appointment.find({ patientId: patientObjectId })
      .sort({ createdAt: -1, appointmentDate: -1 });

    console.log(`Found ${updatedAppointments.length} appointments for patient`);

    res.json({
      success: true,
      data: appointments,
      count: appointments.length
    });
  } catch (err) {
    console.error('Error fetching patient appointments:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PUT /api/appointments/:id
// @desc    Update appointment status
// @access  Private (doctor only)
router.put('/:id', doctorAuth, async (req, res) => {
  try {
    console.log('PUT /api/appointments/:id - Request received');
    console.log('Appointment ID:', req.params.id);
    console.log('Request body:', req.body);
    console.log('Authenticated doctor ID:', req.user.id);

    const { status, notes, doctorNotes, appointmentDate, appointmentTime } = req.body;

    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      console.log('Appointment not found');
      return res.status(404).json({
        success: false,
        msg: 'Appointment not found'
      });
    }

    console.log('Appointment doctor ID:', appointment.doctorId.toString());

    // Check if the authenticated user is the doctor for this appointment
    if (req.user.id !== appointment.doctorId.toString()) {
      console.log('Authorization failed: doctor IDs do not match');
      return res.status(403).json({
        success: false,
        msg: 'Not authorized to update this appointment'
      });
    }

    // Update appointment fields
    if (status) {
      // Map old status values to new unified status
      const statusMapping = {
        'requested': 'pending',
        'confirmed': 'confirmed',
        'completed': 'completed',
        'cancelled': 'cancelled',
        'rejected': 'rejected',
        'pending': 'pending',
        'approved': 'confirmed'
      };
      appointment.status = statusMapping[status] || status;
      console.log('Status updated to:', appointment.status);

      // Generate meeting link when status changes to confirmed and date/time are set
      if (appointment.status === 'confirmed' && appointmentDate && appointmentTime && !appointment.meetingLink) {
        try {
          // Use static Google Meet link for all meetings
          const meetingLink = 'https://meet.google.com/wzy-vvuv-nkp';
          const provider = 'google-meet';
          appointment.meetingLink = meetingLink;
          appointment.meetingProvider = provider;
          console.log('Meeting link generated:', meetingLink);
        } catch (meetingError) {
          console.error('Error generating meeting link:', meetingError);
          // Continue without meeting link
        }
      }
    }
    if (notes) appointment.notes = notes;
    if (doctorNotes) appointment.doctorNotes = doctorNotes;
    if (appointmentDate) appointment.appointmentDate = new Date(appointmentDate);
    if (appointmentTime) appointment.appointmentTime = appointmentTime;

    await appointment.save();

    console.log('Appointment updated successfully');

    res.json({
      success: true,
      msg: 'Appointment updated successfully',
      appointment
    });
  } catch (err) {
    console.error('Error updating appointment:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PATCH /api/appointments/:id
// @desc    Update appointment status (alias for PUT)
// @access  Private (doctor only)
router.patch('/:id', doctorAuth, async (req, res) => {
  try {
    console.log('PATCH /api/appointments/:id - Request received');
    console.log('Appointment ID:', req.params.id);
    console.log('Request body:', req.body);
    console.log('Authenticated doctor ID:', req.user.id);

    const { status, notes, doctorNotes, appointmentDate, appointmentTime } = req.body;

    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      console.log('Appointment not found');
      return res.status(404).json({
        success: false,
        msg: 'Appointment not found'
      });
    }

    console.log('Appointment doctor ID:', appointment.doctorId.toString());

    // Check if the authenticated user is the doctor for this appointment
    if (req.user.id !== appointment.doctorId.toString()) {
      console.log('Authorization failed: doctor IDs do not match');
      return res.status(403).json({
        success: false,
        msg: 'Not authorized to update this appointment'
      });
    }

    // Update appointment fields
    if (status) {
      // Map old status values to new unified status
      const statusMapping = {
        'requested': 'pending',
        'confirmed': 'confirmed',
        'completed': 'completed',
        'cancelled': 'cancelled',
        'rejected': 'rejected',
        'pending': 'pending',
        'approved': 'confirmed'
      };
      appointment.status = statusMapping[status] || status;
      console.log('Status updated to:', appointment.status);
    }
    if (notes) appointment.notes = notes;
    if (doctorNotes) appointment.doctorNotes = doctorNotes;
    if (appointmentDate) appointment.appointmentDate = new Date(appointmentDate);
    if (appointmentTime) appointment.appointmentTime = appointmentTime;

    await appointment.save();

    console.log('Appointment updated successfully via PATCH');

    res.json({
      success: true,
      msg: 'Appointment updated successfully',
      data: appointment
    });
  } catch (err) {
    console.error('Error updating appointment:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   PATCH /api/appointments/:id/status
// @desc    Update appointment status (without auth for UI flexibility)
// @access  Public (should be secured in production)
router.patch('/:id/status', async (req, res) => {
  try {
    console.log('PATCH /api/appointments/:id/status - Request received');
    console.log('Appointment ID:', req.params.id);
    console.log('Request body:', req.body);

    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        msg: 'Status is required'
      });
    }

    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      console.log('Appointment not found');
      return res.status(404).json({
        success: false,
        msg: 'Appointment not found'
      });
    }

    // Map old status values to new unified status
    const statusMapping = {
      'requested': 'pending',
      'confirmed': 'confirmed',
      'completed': 'completed',
      'cancelled': 'cancelled',
      'rejected': 'rejected',
      'pending': 'pending',
      'approved': 'confirmed'
    };
    appointment.status = statusMapping[status] || status;
    console.log('Status updated to:', appointment.status);

    await appointment.save();

    console.log('Appointment status updated successfully');

    res.json({
      success: true,
      msg: 'Appointment status updated successfully',
      data: appointment
    });
  } catch (err) {
    console.error('Error updating appointment status:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   DELETE /api/appointments/:id
// @desc    Delete an appointment
// @access  Public (should be secured in production)
router.delete('/:id', async (req, res) => {
  try {
    console.log('DELETE /api/appointments/:id - Request received');
    console.log('Appointment ID:', req.params.id);

    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      console.log('Appointment not found');
      return res.status(404).json({
        success: false,
        msg: 'Appointment not found'
      });
    }

    await Appointment.findByIdAndDelete(req.params.id);

    console.log('Appointment deleted successfully');

    res.json({
      success: true,
      msg: 'Appointment deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting appointment:', err.message);
    console.error('Stack trace:', err.stack);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

module.exports = { router, Appointment };