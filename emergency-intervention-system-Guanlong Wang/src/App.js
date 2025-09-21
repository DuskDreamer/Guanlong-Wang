import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Pill, User, Phone, AlertTriangle, CheckCircle, FileText, Heart, Activity } from 'lucide-react';
import { getClient, getPatient, getUserInfo, getConditions, getMedicationRequests, getVitalSigns, calculateRiskLevel, formatPatientSummary } from './services/fhirClient';

const App = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [fhirClient, setFhirClient] = useState(null);
  const [currentPatient, setCurrentPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [newAppointment, setNewAppointment] = useState({
    type: '',
    date: '',
    time: '',
    reason: ''
  });
  const [appointments, setAppointments] = useState([
    {
      id: 1,
      patientId: 1,
      type: 'Primary Care Visit',
      date: '2025-09-25',
      time: '14:00',
      provider: 'Dr. Johnson',
      status: 'scheduled'
    },
    {
      id: 2,
      patientId: 2,
      type: 'Follow-up Check',
      date: '2025-09-27',
      time: '10:30',
      provider: 'Dr. Smith',
      status: 'pending'
    }
  ]);

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: 'medication',
      message: 'Patient needs to take Metoprolol at scheduled time',
      time: '20:00',
      urgent: true
    },
    {
      id: 2,
      type: 'followup',
      message: "Follow-up appointment is due tomorrow",
      time: '10:30',
      urgent: false
    }
  ]);

  // Initialize SMART on FHIR client and load patient data
  useEffect(() => {
    const initializeFHIR = async () => {
      try {
        setLoading(true);
        
        // Check if we're in a SMART launch context
        const client = await getClient();
        if (client) {
          setFhirClient(client);
          
          // Load patient data
          const patient = await getPatient(client);
          if (patient) {
            const conditions = await getConditions(client, patient.id);
            const medications = await getMedicationRequests(client, patient.id);
            const vitals = await getVitalSigns(client, patient.id);
            
            const patientSummary = formatPatientSummary(patient, conditions, medications, vitals);
            const riskAssessment = calculateRiskLevel(patient, conditions, vitals);
            
            setCurrentPatient({
              ...patientSummary,
              riskLevel: riskAssessment.level,
              riskFactors: riskAssessment.factors,
              fhirData: { patient, conditions, medications, vitals }
            });
          }
        }
        
        setLoading(false);
      } catch (err) {
        console.error('FHIR initialization error:', err);
        setError('Failed to load patient data from FHIR server');
        setLoading(false);
      }
    };

    initializeFHIR();
  }, []);

  // Handle appointment creation
  const handleCreateAppointment = async () => {
    if (!newAppointment.type || !newAppointment.date || !newAppointment.time) {
      alert('Please fill in all required fields');
      return;
    }

    const appointment = {
      id: Date.now(),
      patientId: currentPatient?.id || 'current-patient',
      patientName: currentPatient?.name || 'Current Patient',
      type: newAppointment.type,
      date: newAppointment.date,
      time: newAppointment.time,
      reason: newAppointment.reason,
      provider: 'Dr. Johnson',
      status: 'scheduled'
    };

    // Add to appointments list
    setAppointments(prev => [...prev, appointment]);
    
    // Reset form
    setNewAppointment({
      type: '',
      date: '',
      time: '',
      reason: ''
    });
    
    setShowAppointmentModal(false);
    alert('Appointment created successfully!');
  };

  // Cancel appointment
  const handleCancelAppointment = (appointmentId) => {
    setAppointments(prev => prev.map(apt => 
      apt.id === appointmentId 
        ? { ...apt, status: 'cancelled' }
        : apt
    ));
    alert('Appointment cancelled');
  };

  // Edit appointment
  const handleEditAppointment = (appointment) => {
    setEditingAppointment(appointment);
    setNewAppointment({
      type: appointment.type,
      date: appointment.date,
      time: appointment.time,
      reason: appointment.reason || ''
    });
    setShowAppointmentModal(true);
  };

  // Update appointment
  const handleUpdateAppointment = () => {
    if (!newAppointment.type || !newAppointment.date || !newAppointment.time) {
      alert('Please fill in all required fields');
      return;
    }

    setAppointments(prev => prev.map(apt => 
      apt.id === editingAppointment.id 
        ? {
            ...apt,
            type: newAppointment.type,
            date: newAppointment.date,
            time: newAppointment.time,
            reason: newAppointment.reason,
            status: 'scheduled' // Reset to scheduled when edited
          }
        : apt
    ));
    
    // Reset form and close modal
    setNewAppointment({
      type: '',
      date: '',
      time: '',
      reason: ''
    });
    setEditingAppointment(null);
    setShowAppointmentModal(false);
    alert('Appointment updated successfully!');
  };

  // Close appointment modal
  const handleCloseAppointmentModal = () => {
    setShowAppointmentModal(false);
    setEditingAppointment(null);
    setNewAppointment({
      type: '',
      date: '',
      time: '',
      reason: ''
    });
  };

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <h2 className="mt-4 text-xl font-semibold text-gray-700">Loading Patient Data...</h2>
          <p className="text-gray-500">Connecting to SMART on FHIR Server</p>
        </div>
      </div>
    );
  }

  // Error screen
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-16 w-16 text-red-500 mx-auto" />
          <h2 className="mt-4 text-xl font-semibold text-red-700">Loading Failed</h2>
          <p className="text-gray-500 mt-2">{error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  // Dashboard - Display Real FHIR Data
  const Dashboard = () => {
    const todayDate = new Date().toISOString().split('T')[0];
    const highRiskCount = currentPatient ? (currentPatient.riskLevel === 'high' ? 1 : 0) : 1;
    const mediumRiskCount = currentPatient ? (currentPatient.riskLevel === 'medium' ? 1 : 0) : 1;
    const todayAppointments = appointments.filter(a => a.date === todayDate).length;

    return (
      <div className="space-y-6">
        {/* Patient Overview */}
        {currentPatient && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-blue-800 mb-3">Current Patient Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-gray-600">Name</p>
                <p className="font-semibold">{currentPatient.name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Age</p>
                <p className="font-semibold">{currentPatient.age} years</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Risk Level</p>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  currentPatient.riskLevel === 'high' ? 'bg-red-100 text-red-800' :
                  currentPatient.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-green-100 text-green-800'
                }`}>
                  {currentPatient.riskLevel === 'high' ? 'High Risk' :
                   currentPatient.riskLevel === 'medium' ? 'Medium Risk' : 'Low Risk'}
                </span>
              </div>
            </div>
            
            {/* Display current patient conditions */}
            {currentPatient.conditions && currentPatient.conditions.length > 0 && (
              <div className="mt-4">
                <p className="text-sm text-gray-600 mb-2">Current Conditions</p>
                <div className="flex flex-wrap gap-2">
                  {currentPatient.conditions.map((condition, index) => (
                    <span key={index} className="px-2 py-1 bg-orange-100 text-orange-800 rounded text-sm">
                      {condition}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 text-sm font-medium">High-Risk Patients</p>
                <p className="text-2xl font-bold text-red-800">{highRiskCount}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-600" />
            </div>
          </div>
          
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-600 text-sm font-medium">Medium-Risk Patients</p>
                <p className="text-2xl font-bold text-yellow-800">{mediumRiskCount}</p>
              </div>
              <Activity className="h-8 w-8 text-yellow-600" />
            </div>
          </div>
          
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-600 text-sm font-medium">Today's Appointments</p>
                <p className="text-2xl font-bold text-green-800">{todayAppointments}</p>
              </div>
              <Calendar className="h-8 w-8 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2 text-orange-500" />
            Urgent Alerts
          </h3>
          <div className="space-y-3">
            {notifications.map(notification => (
              <div key={notification.id} className={`p-3 rounded-lg border-l-4 ${
                notification.urgent ? 'border-red-500 bg-red-50' : 'border-blue-500 bg-blue-50'
              }`}>
                <p className="font-medium">{notification.message}</p>
                <p className="text-sm text-gray-600">{notification.time}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Patients - Display FHIR Patient Data
  const PatientManagement = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center">
            <User className="h-5 w-5 mr-2" />
            Patient Information
          </h3>
        </div>
        <div className="divide-y divide-gray-200">
          {currentPatient ? (
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <div className={`w-3 h-3 rounded-full ${
                        currentPatient.riskLevel === 'high' ? 'bg-red-500' : 
                        currentPatient.riskLevel === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                      }`}></div>
                    </div>
                    <div>
                      <p className="text-lg font-medium">{currentPatient.name}</p>
                      <p className="text-gray-600">{currentPatient.age} years | {currentPatient.gender}</p>
                    </div>
                  </div>
                  
                  {/* Patient Details */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium text-gray-800 mb-2">Medical Conditions</h4>
                      {currentPatient.conditions && currentPatient.conditions.length > 0 ? (
                        <div className="space-y-1">
                          {currentPatient.conditions.map((condition, index) => (
                            <span key={index} className="inline-block px-2 py-1 bg-red-100 text-red-800 rounded text-sm mr-2">
                              {condition}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm">No medical conditions recorded</p>
                      )}
                    </div>
                    
                    <div>
                      <h4 className="font-medium text-gray-800 mb-2">Current Medications</h4>
                      {currentPatient.medications && currentPatient.medications.length > 0 ? (
                        <div className="space-y-1">
                          {currentPatient.medications.slice(0, 3).map((med, index) => (
                            <p key={index} className="text-sm text-gray-600">• {med.name}</p>
                          ))}
                          {currentPatient.medications.length > 3 && (
                            <p className="text-sm text-blue-600">+ {currentPatient.medications.length - 3} more</p>
                          )}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm">No medications recorded</p>
                      )}
                    </div>
                  </div>

                  {/* Risk Factors */}
                  {currentPatient.riskFactors && currentPatient.riskFactors.length > 0 && (
                    <div className="mt-4">
                      <h4 className="font-medium text-gray-800 mb-2">Risk Factors</h4>
                      <div className="flex flex-wrap gap-2">
                        {currentPatient.riskFactors.map((factor, index) => (
                          <span key={index} className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-sm">
                            {factor}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <button 
                  onClick={() => setActiveTab('dashboard')}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  View Dashboard
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center">
              <User className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500">Loading patient information...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Medications - Display Real FHIR Medication Data
  const MedicationManagement = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center">
            <Pill className="h-5 w-5 mr-2" />
            Medication Management
          </h3>
        </div>
        <div className="p-6">
          {currentPatient ? (
            <div>
              <h4 className="font-semibold text-gray-800 mb-3">{currentPatient.name}</h4>
              <div className="space-y-3">
                {currentPatient.medications && currentPatient.medications.length > 0 ? (
                  currentPatient.medications.map((med, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg border border-blue-200 bg-blue-50">
                      <div className="flex items-center space-x-3">
                        <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                        <div>
                          <p className="font-medium">{med.name}</p>
                          <p className="text-sm text-gray-600">Dosage: {med.dosage}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Active
                        </span>
                        <button className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700">
                          Record Taken
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <Pill className="h-12 w-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-500">No medications recorded</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <Pill className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500">Loading patient medication information...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Appointments - Implement Real Appointment Functionality
  const AppointmentManagement = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center">
              <Calendar className="h-5 w-5 mr-2" />
              Appointment Management
            </h3>
            <button 
              onClick={() => setShowAppointmentModal(true)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
            >
              New Appointment
            </button>
          </div>
        </div>
        <div className="divide-y divide-gray-200">
          {appointments.length > 0 ? (
            appointments.map(appointment => (
              <div key={appointment.id} className="p-6 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <Calendar className="h-5 w-5 text-gray-400" />
                      <div>
                        <p className="font-semibold">
                          {appointment.patientName || currentPatient?.name || 'Patient'} - {appointment.type}
                        </p>
                        <p className="text-gray-600">{appointment.date} {appointment.time}</p>
                        <p className="text-sm text-gray-500">Provider: {appointment.provider}</p>
                        {appointment.reason && (
                          <p className="text-sm text-gray-500">Reason: {appointment.reason}</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      appointment.status === 'scheduled' ? 'bg-green-100 text-green-800' : 
                      appointment.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {appointment.status === 'scheduled' ? 'Scheduled' : 
                       appointment.status === 'cancelled' ? 'Cancelled' : 'Pending'}
                    </span>
                    {appointment.status === 'scheduled' && (
                      <button 
                        onClick={() => handleCancelAppointment(appointment.id)}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        Cancel
                      </button>
                    )}
                    <button 
                      onClick={() => handleEditAppointment(appointment)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-6 text-center">
              <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500">No appointments scheduled</p>
              <button 
                onClick={() => setShowAppointmentModal(true)}
                className="mt-3 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                Schedule First Appointment
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Health Education
  const HealthEducation = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center">
            <FileText className="h-5 w-5 mr-2" />
            Health Education Resources
          </h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <Heart className="h-6 w-6 text-red-500 mr-2" />
                <h4 className="font-semibold">Heart Disease Management</h4>
              </div>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• How to monitor blood pressure and heart rate</li>
                <li>• Heart-healthy diet guidelines</li>
                <li>• Recommended moderate exercise</li>
                <li>• Recognizing and handling emergencies</li>
              </ul>
              <button className="mt-3 text-blue-600 hover:text-blue-800 text-sm font-medium">
                View complete guide →
              </button>
            </div>
            
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center mb-3">
                <Activity className="h-6 w-6 text-green-500 mr-2" />
                <h4 className="font-semibold">Diabetes Management</h4>
              </div>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Blood glucose monitoring tips</li>
                <li>• Diet planning and nutrition</li>
                <li>• Insulin usage guidance</li>
                <li>• Complications prevention</li>
              </ul>
              <button className="mt-3 text-blue-600 hover:text-blue-800 text-sm font-medium">
                View complete guide →
              </button>
            </div>
          </div>
        </div>
      </div>
      
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h4 className="font-semibold text-blue-800 mb-3">Emergency Response Guide</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded p-3">
            <h5 className="font-medium text-red-600 mb-2">Chest Pain</h5>
            <p className="text-sm">Call 911 immediately, stay calm, and take nitroglycerin if prescribed.</p>
          </div>
          <div className="bg-white rounded p-3">
            <h5 className="font-medium text-red-600 mb-2">Breathing Difficulty</h5>
            <p className="text-sm">Sit upright, use rescue inhaler if available, and seek help.</p>
          </div>
          <div className="bg-white rounded p-3">
            <h5 className="font-medium text-red-600 mb-2">Abnormal Blood Sugar</h5>
            <p className="text-sm">Check blood glucose and take glucose or insulin as appropriate.</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <Heart className="h-8 w-8 text-blue-600 mr-3" />
              <h1 className="text-2xl font-bold text-gray-900">Emergency Intervention System</h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <Clock className="h-4 w-4" />
                <span>Healthcare System | {new Date().toLocaleDateString()}</span>
              </div>
              <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                User Settings
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex">
          {/* Sidebar */}
          <nav className="w-64 bg-white rounded-lg shadow mr-8">
            <div className="p-6">
              <ul className="space-y-2">
                {[
                  { id: 'dashboard', name: 'Dashboard', icon: Activity },
                  { id: 'patients', name: 'Patients', icon: User },
                  { id: 'medications', name: 'Medications', icon: Pill },
                  { id: 'appointments', name: 'Appointments', icon: Calendar },
                  { id: 'education', name: 'Health Education', icon: FileText }
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg flex items-center space-x-3 transition-colors ${
                          activeTab === item.id
                            ? 'bg-blue-100 text-blue-700 font-medium'
                            : 'text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{item.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          {/* Content */}
          <main className="flex-1">
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'patients' && <PatientManagement />}
            {activeTab === 'medications' && <MedicationManagement />}
            {activeTab === 'appointments' && <AppointmentManagement />}
            {activeTab === 'education' && <HealthEducation />}
          </main>
        </div>
      </div>

      {/* Appointment Creation Modal */}
      {showAppointmentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">
              {editingAppointment ? 'Edit Appointment' : 'Create New Appointment'}
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Appointment Type *
                </label>
                <select
                  value={newAppointment.type}
                  onChange={(e) => setNewAppointment(prev => ({ ...prev, type: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select appointment type</option>
                  <option value="Routine Checkup">Routine Checkup</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Emergency Visit">Emergency Visit</option>
                  <option value="Vaccination">Vaccination</option>
                  <option value="Lab Test">Lab Test</option>
                  <option value="Telemedicine">Telemedicine</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Appointment Date *
                </label>
                <input
                  type="date"
                  value={newAppointment.date}
                  onChange={(e) => setNewAppointment(prev => ({ ...prev, date: e.target.value }))}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Appointment Time *
                </label>
                <select
                  value={newAppointment.time}
                  onChange={(e) => setNewAppointment(prev => ({ ...prev, time: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select time</option>
                  <option value="09:00">09:00 AM</option>
                  <option value="09:30">09:30 AM</option>
                  <option value="10:00">10:00 AM</option>
                  <option value="10:30">10:30 AM</option>
                  <option value="11:00">11:00 AM</option>
                  <option value="11:30">11:30 AM</option>
                  <option value="14:00">02:00 PM</option>
                  <option value="14:30">02:30 PM</option>
                  <option value="15:00">03:00 PM</option>
                  <option value="15:30">03:30 PM</option>
                  <option value="16:00">04:00 PM</option>
                  <option value="16:30">04:30 PM</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason for Visit
                </label>
                <textarea
                  value={newAppointment.reason}
                  onChange={(e) => setNewAppointment(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Please describe the reason for this appointment or symptoms..."
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={handleCloseAppointmentModal}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={editingAppointment ? handleUpdateAppointment : handleCreateAppointment}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {editingAppointment ? 'Update Appointment' : 'Create Appointment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;