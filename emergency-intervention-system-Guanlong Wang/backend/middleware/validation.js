// backend/middleware/validation.js
const { body, param, query, validationResult } = require('express-validator');

// Sanitize input middleware
const sanitizeInput = (req, res, next) => {
  // Remove any potential XSS or injection attempts
  const sanitize = (obj) => {
    for (let key in obj) {
      if (typeof obj[key] === 'string') {
        // Basic HTML sanitization
        obj[key] = obj[key]
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
          .replace(/javascript:/gi, '')
          .replace(/on\w+\s*=/gi, '');
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitize(obj[key]);
      }
    }
  };

  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  if (req.params) sanitize(req.params);
  
  next();
};

// Validation result handler
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// User validation rules
const userValidationRules = {
  register: [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Please provide a valid email'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters long')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
    body('name')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Name must be between 2 and 50 characters')
      .matches(/^[a-zA-Z\s]+$/)
      .withMessage('Name can only contain letters and spaces'),
    body('role')
      .isIn(['patient', 'doctor', 'admin'])
      .withMessage('Role must be either patient, doctor, or admin'),
    body('hasAcceptedPrivacy')
      .isBoolean()
      .custom((value) => {
        if (!value) {
          throw new Error('You must accept the privacy policy to register');
        }
        return true;
      })
  ],
  
  login: [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Please provide a valid email'),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
  ],

  updateProfile: [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Name must be between 2 and 50 characters'),
    body('profile.age')
      .optional()
      .isInt({ min: 0, max: 150 })
      .withMessage('Age must be a valid number between 0 and 150'),
    body('profile.gender')
      .optional()
      .isIn(['male', 'female', 'other', 'prefer-not-to-say'])
      .withMessage('Gender must be a valid option'),
    body('profile.phone')
      .optional()
      .matches(/^[\+]?[1-9][\d]{0,15}$/)
      .withMessage('Please provide a valid phone number')
  ]
};

// Patient validation rules
const patientValidationRules = {
  create: [
    body('medicalRecordNumber')
      .optional()
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage('Medical record number must be between 1 and 50 characters'),
    body('bloodType')
      .optional()
      .isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
      .withMessage('Blood type must be valid'),
    body('riskLevel')
      .optional()
      .isIn(['low', 'medium', 'high', 'critical'])
      .withMessage('Risk level must be valid')
  ],

  updateVitals: [
    body('bloodPressure.systolic')
      .optional()
      .isInt({ min: 50, max: 250 })
      .withMessage('Systolic pressure must be between 50 and 250'),
    body('bloodPressure.diastolic')
      .optional()
      .isInt({ min: 30, max: 150 })
      .withMessage('Diastolic pressure must be between 30 and 150'),
    body('heartRate')
      .optional()
      .isInt({ min: 30, max: 200 })
      .withMessage('Heart rate must be between 30 and 200'),
    body('temperature.value')
      .optional()
      .isFloat({ min: 30, max: 45 })
      .withMessage('Temperature must be between 30 and 45'),
    body('weight.value')
      .optional()
      .isFloat({ min: 0.5, max: 500 })
      .withMessage('Weight must be between 0.5 and 500'),
    body('height.value')
      .optional()
      .isFloat({ min: 30, max: 250 })
      .withMessage('Height must be between 30 and 250')
  ]
};

// Appointment validation rules
const appointmentValidationRules = {
  create: [
    body('patientId')
      .isMongoId()
      .withMessage('Patient ID must be a valid MongoDB ObjectId'),
    body('doctorId')
      .isMongoId()
      .withMessage('Doctor ID must be a valid MongoDB ObjectId'),
    body('date')
      .isISO8601()
      .toDate()
      .withMessage('Date must be a valid date'),
    body('startTime')
      .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
      .withMessage('Start time must be in HH:MM format'),
    body('endTime')
      .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
      .withMessage('End time must be in HH:MM format'),
    body('type')
      .isIn(['consultation', 'follow-up', 'emergency', 'routine-checkup',
             'vaccination', 'lab-test', 'procedure', 'telemedicine'])
      .withMessage('Appointment type must be valid'),
    body('priority')
      .optional()
      .isIn(['low', 'normal', 'high', 'urgent'])
      .withMessage('Priority must be valid'),
    body('reason')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Reason must be less than 500 characters')
  ],

  update: [
    param('id')
      .isMongoId()
      .withMessage('Appointment ID must be a valid MongoDB ObjectId'),
    body('status')
      .optional()
      .isIn(['scheduled', 'confirmed', 'in-progress', 'completed',
             'cancelled', 'no-show', 'rescheduled'])
      .withMessage('Status must be valid'),
    body('notes')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Notes must be less than 1000 characters')
  ]
};

// Common parameter validation
const paramValidation = {
  mongoId: [
    param('id')
      .isMongoId()
      .withMessage('ID must be a valid MongoDB ObjectId')
  ]
};

// Query validation
const queryValidation = {
  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100')
  ]
};

module.exports = {
  sanitizeInput,
  validate,
  userValidationRules,
  patientValidationRules,
  appointmentValidationRules,
  paramValidation,
  queryValidation
};
