const mongoose = require('mongoose');

// Unified Appointment Schema - Single source of truth
const appointmentSchema = new mongoose.Schema({
  // Doctor Information
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true,
    index: true
  },
  doctorName: {
    type: String,
    required: true
  },
  doctorSpecialty: {
    type: String,
    required: true
  },
  
  // Patient Information
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Optional for guest bookings
  },
  patientName: {
    type: String,
    required: true
  },
  patientEmail: {
    type: String,
    required: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  patientAge: {
    type: String,
    required: true
  },
  patientGender: {
    type: String,
    required: true,
    enum: ['male', 'female', 'other']
  },
  
  // Medical Information
  medicalHistory: {
    type: String,
    default: ''
  },
  currentMedications: [{
    type: String
  }],
  allergies: [{
    type: String
  }],
  symptoms: {
    type: String,
    default: ''
  },
  mentalHealthConcern: {
    type: String,
    default: ''
  },
  hasCompletedQuestionnaire: {
    type: Boolean,
    default: false
  },
  
  // Appointment Details
  appointmentDate: {
    type: Date,
    index: true
  },
  appointmentTime: {
    type: String
  },
  type: {
    type: String,
    enum: ['in-person', 'video', 'virtual'],
    default: 'virtual'
  },
  
  // Status tracking - Unified status field
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'completed', 'cancelled', 'rejected'],
    default: 'pending',
    index: true
  },
  
  // Additional fields
  notes: {
    type: String,
    default: ''
  },
  doctorNotes: {
    type: String,
    default: ''
  },
  
  // Meeting link information
  meetingLink: {
    type: String
  },
  meetingProvider: {
    type: String,
    enum: ['google-meet', 'cal.com', 'placeholder', 'manual'],
    default: 'placeholder'
  },
  
  // Cal.com integration
  calComEventId: {
    type: String
  },
  calComBookingLink: {
    type: String
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  
  // For tracking which system created it
  source: {
    type: String,
    enum: ['patient_registration', 'doctor_booking', 'cal_com', 'manual'],
    default: 'patient_registration'
  }
}, { 
  timestamps: true 
});

appointmentSchema.index({ doctorId: 1, status: 1 });
appointmentSchema.index({ patientId: 1, status: 1 });
appointmentSchema.index({ patientEmail: 1 });
appointmentSchema.index({ appointmentDate: -1 });
appointmentSchema.index({ createdAt: -1 });

appointmentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

appointmentSchema.virtual('formattedDate').get(function() {
  if (!this.appointmentDate) return 'Not scheduled';
  return new Date(this.appointmentDate).toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
});

appointmentSchema.virtual('formattedTime').get(function() {
  if (!this.appointmentDate) return this.appointmentTime || 'Not scheduled';
  return new Date(this.appointmentDate).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });
});

appointmentSchema.methods.isUpcoming = function() {
  if (!this.appointmentDate) return false;
  return new Date(this.appointmentDate) > new Date() && 
         (this.status === 'pending' || this.status === 'confirmed');
};

appointmentSchema.methods.isPast = function() {
  if (!this.appointmentDate) return false;
  return new Date(this.appointmentDate) < new Date();
};

appointmentSchema.statics.findByDoctor = function(doctorId, status = null) {
  const query = { doctorId: new mongoose.Types.ObjectId(doctorId) };
  if (status) query.status = status;
  return this.find(query).sort({ appointmentDate: -1, createdAt: -1 });
};

// Static method to find appointments by patient
appointmentSchema.statics.findByPatient = function(patientId, status = null) {
  const query = { patientId: new mongoose.Types.ObjectId(patientId) };
  if (status) query.status = status;
  return this.find(query).sort({ appointmentDate: -1, createdAt: -1 });
};

const Appointment = mongoose.model('Appointment', appointmentSchema);

module.exports = Appointment;
