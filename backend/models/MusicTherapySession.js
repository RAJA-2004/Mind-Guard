const mongoose = require('mongoose');

const musicTherapySessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  playlistId: {
    type: String,
    required: true
  },
  trackId: {
    type: String,
    required: false
  },
  duration: {
    type: Number, // in seconds
    required: true
  },
  completed: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  feedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    helpful: Boolean,
    comments: String
  }
}, {
  timestamps: true
});

// Index for efficient querying
musicTherapySessionSchema.index({ userId: 1, timestamp: -1 });
musicTherapySessionSchema.index({ playlistId: 1 });

module.exports = mongoose.model('MusicTherapySession', musicTherapySessionSchema);
