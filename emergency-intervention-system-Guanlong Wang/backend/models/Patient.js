// backend/models/Patient.js
const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  medicalRecordNumber: {
    type: String,
    unique: true,
    sparse: true
  },
  bloodType: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  allergies: [{
    allergen: String,
    severity: {
      type: String,
      enum: ['mild', 'moderate', 'severe']
    },
    reactions: [String]
  }],
  medicalHistory: [{
    condition: String,
    diagnosedDate: Date,
    status: {
      type: String,
      enum: ['active', 'resolved', 'managed', 'chronic']
    },
    notes: String
  }],
  medications: [{
    name: String,
    genericName: String,
    dosage: String,
    frequency: String,
    route: {
      type: String,
      enum: ['oral', 'injection', 'topical', 'inhalation', 'other']
    },
    startDate: Date,
    endDate: Date,
    prescribedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    sideEffects: [String],
    isActive: {
      type: Boolean,
      default: true
    },
    adherence: [{
      date: Date,
      taken: Boolean,
      time: String,
      notes: String
    }]
  }],
  vitals: [{
    recordedAt: {
      type: Date,
      default: Date.now
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    bloodPressure: {
      systolic: Number,
      diastolic: Number
    },
    heartRate: Number,
    temperature: {
      value: Number,
      unit: {
        type: String,
        enum: ['celsius', 'fahrenheit'],
        default: 'celsius'
      }
    },
    respiratoryRate: Number,
    oxygenSaturation: Number,
    weight: {
      value: Number,
      unit: {
        type: String,
        enum: ['kg', 'lbs'],
        default: 'kg'
      }
    },
    height: {
      value: Number,
      unit: {
        type: String,
        enum: ['cm', 'inches'],
        default: 'cm'
      }
    },
    bloodGlucose: {
      value: Number,
      unit: {
        type: String,
        enum: ['mg/dL', 'mmol/L'],
        default: 'mg/dL'
      },
      testType: {
        type: String,
        enum: ['fasting', 'random', 'postprandial']
      }
    },
    notes: String
  }],
  riskLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  riskFactors: [{
    factor: String,
    severity: {
      type: String,
      enum: ['low', 'medium', 'high']
    },
    dateIdentified: Date
  }],
  assignedDoctors: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  primaryCarePhysician: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  insuranceInfo: {
    provider: String,
    policyNumber: String,
    groupNumber: String,
    validUntil: Date
  },
  emergencyProtocols: [{
    condition: String,
    protocol: String,
    medications: [String],
    contacts: [{
      name: String,
      phone: String,
      role: String
    }]
  }]
}, {
  timestamps: true
});

// Calculate BMI virtual property
patientSchema.virtual('bmi').get(function() {
  const latestVital = this.vitals[this.vitals.length - 1];
  if (latestVital && latestVital.weight && latestVital.height) {
    const weight = latestVital.weight.unit === 'kg' ?
      latestVital.weight.value : latestVital.weight.value * 0.453592;
    const height = latestVital.height.unit === 'cm' ?
      latestVital.height.value / 100 : latestVital.height.value * 0.0254;
    return (weight / (height * height)).toFixed(2);
  }
  return null;
});

module.exports = mongoose.model('Patient', patientSchema);
