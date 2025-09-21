// backend/models/PrivacyConsent.js
const mongoose = require('mongoose');

const privacyConsentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  version: {
    type: String,
    required: true
  },
  acceptedAt: {
    type: Date,
    default: Date.now,
    required: true
  },
  ipAddress: String,
  userAgent: String,
  consentDetails: {
    dataCollection: {
      type: Boolean,
      required: true
    },
    dataSharing: {
      type: Boolean,
      required: true
    },
    emergencyAccess: {
      type: Boolean,
      required: true
    },
    researchUse: {
      type: Boolean,
      default: false
    },
    marketing: {
      type: Boolean,
      default: false
    }
  },
  withdrawnAt: Date,
  withdrawalReason: String,
  expiresAt: Date
}, {
  timestamps: true
});

// Index for finding latest consent
privacyConsentSchema.index({ userId: 1, acceptedAt: -1 });

module.exports = mongoose.model('PrivacyConsent', privacyConsentSchema);
