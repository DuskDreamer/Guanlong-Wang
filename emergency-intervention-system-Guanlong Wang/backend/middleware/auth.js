// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verify JWT token
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        error: 'Access denied. No token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

    // Get fresh user data from database
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        error: 'Invalid token. User not found.'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        error: 'Account is deactivated.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Invalid token.'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token expired. Please login again.'
      });
    }

    console.error('Authentication error:', error);
    res.status(500).json({
      error: 'Server error during authentication.'
    });
  }
};

// Role-based access control
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required.'
      });
    }

    const userRole = req.user.role;
    const allowedRoles = Array.isArray(roles) ? roles : [roles];

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: `Access denied. Required role(s): ${allowedRoles.join(', ')}`
      });
    }

    next();
  };
};

// Check if user can access patient data
const canAccessPatientData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const patientId = req.params.patientId || req.params.id;

    // Admins can access all patient data
    if (userRole === 'admin') {
      return next();
    }

    // Patients can only access their own data
    if (userRole === 'patient') {
      const Patient = require('../models/Patient');
      const patient = await Patient.findOne({ userId: userId });
      
      if (!patient || patient._id.toString() !== patientId) {
        return res.status(403).json({
          error: 'Access denied. You can only access your own data.'
        });
      }
      return next();
    }

    // Doctors can access data of their assigned patients
    if (userRole === 'doctor') {
      const Patient = require('../models/Patient');
      const patient = await Patient.findById(patientId);
      
      if (!patient) {
        return res.status(404).json({
          error: 'Patient not found.'
        });
      }

      if (!patient.assignedDoctors.includes(userId)) {
        return res.status(403).json({
          error: 'Access denied. You are not assigned to this patient.'
        });
      }
      return next();
    }

    res.status(403).json({
      error: 'Access denied.'
    });
  } catch (error) {
    console.error('Authorization error:', error);
    res.status(500).json({
      error: 'Server error during authorization.'
    });
  }
};

// Rate limiting for sensitive operations
const sensitiveOperationLimiter = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const attempts = new Map();

  return (req, res, next) => {
    const key = req.ip + (req.user ? req.user._id : '');
    const now = Date.now();
    
    // Clean up old attempts
    const userAttempts = attempts.get(key) || [];
    const recentAttempts = userAttempts.filter(time => now - time < windowMs);

    if (recentAttempts.length >= maxAttempts) {
      return res.status(429).json({
        error: 'Too many attempts. Please try again later.',
        retryAfter: Math.ceil((recentAttempts[0] + windowMs - now) / 1000)
      });
    }

    recentAttempts.push(now);
    attempts.set(key, recentAttempts);

    next();
  };
};

module.exports = {
  authenticateToken,
  requireRole,
  canAccessPatientData,
  sensitiveOperationLimiter
};