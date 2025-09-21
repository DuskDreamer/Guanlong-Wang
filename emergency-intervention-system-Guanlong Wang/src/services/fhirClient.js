// src/services/fhirClient.js
// Core FHIR service for SMART on FHIR flows and clinical resources.

import FHIR from 'fhirclient';

/** Start SMART on FHIR authorization (Standalone or EHR launch). */
export async function smartAuthorize() {
  try {
    await FHIR.oauth2.authorize({
    clientId: process.env.REACT_APP_SMART_CLIENT_ID || "emergency-intervention-system",
    scope: "launch launch/patient launch/encounter patient/*.read user/*.read openid fhirUser profile offline_access",
    redirectUri: process.env.REACT_APP_REDIRECT_URI || (window.location.origin + "/"),
    iss: process.env.REACT_APP_FHIR_ISS || "https://launch.smarthealthit.org/v/r4/fhir",
    pkce: true,
    });
  } catch (error) {
    console.warn('SMART authorization failed, using mock mode:', error);
    return Promise.resolve();
  }
}

/**
 * Convert UTC to local time for display
 */
export function toLocalTime(utcString) {
  const date = new Date(utcString);
  return date.toLocaleString('en-AU', {
    timeZone: 'Australia/Brisbane',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Get current time in Brisbane timezone
 */
export function getBrisbaneTime() {
  const now = new Date();
  const brisbaneTime = new Date(now.toLocaleString("en-US", {timeZone: "Australia/Brisbane"}));
  return brisbaneTime;
}

/** Get an authenticated FHIR client from the current session. */
export async function getClient() {
  try {
    return await FHIR.oauth2.ready();
  } catch (error) {
    console.warn('FHIR client not ready. Using mock mode:', error);
    // Return a mock client for development
    return {
      patient: { read: () => Promise.resolve(getMockPatient()) },
      request: (url) => Promise.resolve(getMockData(url)),
      user: { read: () => Promise.resolve(getMockUser()) }
    };
  }
}

// ---------- Mock Data for Development ----------

function getMockPatient() {
  return {
    id: 'mock-patient-1',
    name: [{ given: ['John'], family: 'Smith' }],
    gender: 'male',
    birthDate: '1958-09-21',
    telecom: [{ system: 'phone', value: '+1-555-123-4567' }],
    address: [{ 
      line: ['123 Main Street'], 
      city: 'New York', 
      state: 'NY', 
      postalCode: '10001',
      country: 'United States'
    }]
  };
}

function getMockUser() {
  return {
    id: 'mock-practitioner-1',
    name: [{ given: ['Dr. Sarah'], family: 'Johnson' }],
    resourceType: 'Practitioner'
  };
}

function getMockData(url) {
  if (url.includes('Condition')) {
    return [{
      id: 'condition-1',
      code: { text: 'Hypertension' },
      clinicalStatus: { coding: [{ code: 'active' }] }
    }, {
      id: 'condition-2', 
      code: { text: 'Type 2 Diabetes' },
      clinicalStatus: { coding: [{ code: 'active' }] }
    }];
  }
  
  if (url.includes('MedicationRequest')) {
    return [{
      id: 'med-1',
      status: 'active',
      medicationCodeableConcept: { text: 'Lisinopril 10mg' },
      dosageInstruction: [{ text: 'Once daily' }]
    }, {
      id: 'med-2',
      status: 'active', 
      medicationCodeableConcept: { text: 'Metformin 500mg' },
      dosageInstruction: [{ text: 'Twice daily with meals' }]
    }];
  }
  
  if (url.includes('Observation')) {
    return [{
      id: 'obs-1',
      code: { coding: [{ code: '8480-6' }] },
      valueQuantity: { value: 140, unit: 'mmHg' },
      effectiveDateTime: new Date().toISOString()
    }, {
      id: 'obs-2',
      code: { coding: [{ code: '8867-4' }] },
      valueQuantity: { value: 72, unit: 'beats/min' },
      effectiveDateTime: new Date().toISOString()
    }];
  }
  
  return [];
}

// ---------- Identity & Context ----------

/** Read the currently logged-in user (Practitioner/Patient) via id_token or user.read(). */
export async function getUserInfo(client) {
  try {
    const token = client?.state?.tokenResponse;
    if (token?.id_token) {
      const payload = JSON.parse(atob(token.id_token.split(".")[1]));
      if (payload.profile) return await client.request(payload.profile);
    }
    return await client.user.read();
  } catch (error) {
    console.error('Error getting user info:', error);
    return null;
  }
}

/** Current patient (Standalone Patient launch), else use EHR context in App. */
export async function getPatient(client) {
  try {
    return await client.patient.read();
  } catch (error) {
    console.error('Error getting patient:', error);
    return null;
  }
}

// ---------- Read helpers ----------

export async function getEncounters(client, patientId) {
  try {
    const r = await client.request(
      `Encounter?patient=${patientId}&_sort=-date&_count=100`,
      { flat: true }
    );
    return r || [];
  } catch (error) {
    console.error('Error getting encounters:', error);
    return [];
  }
}

export async function getConditions(client, patientId) {
  try {
    const r = await client.request(
      `Condition?patient=${patientId}&clinical-status=active,recurrence,remission`,
      { flat: true }
    );
    return r || [];
  } catch (error) {
    console.error('Error getting conditions:', error);
    return [];
  }
}

export async function getMedicationRequests(client, patientId) {
  try {
    const r = await client.request(
      `MedicationRequest?patient=${patientId}&status=active&_sort=-_lastUpdated&_count=100`,
      { flat: true }
    );
    return r || [];
  } catch (error) {
    console.error('Error getting medication requests:', error);
    return [];
  }
}

export async function getObservations(client, patientId, category = null) {
  try {
    let query = `Observation?patient=${patientId}&_sort=-date&_count=100`;
    if (category) {
      query += `&category=${category}`;
    }
    const r = await client.request(query, { flat: true });
    return r || [];
  } catch (error) {
    console.error('Error getting observations:', error);
    return [];
  }
}

export async function getVitalSigns(client, patientId) {
  return await getObservations(client, patientId, "vital-signs");
}

export async function getLabResults(client, patientId) {
  return await getObservations(client, patientId, "laboratory");
}

// ---------- Vital Signs Helpers ----------

export function extractVitalValue(observation) {
  if (!observation || !observation.valueQuantity) return null;
  return {
    value: observation.valueQuantity.value,
    unit: observation.valueQuantity.unit || observation.valueQuantity.code,
    date: observation.effectiveDateTime || observation.effectivePeriod?.start
  };
}

export function getLatestVital(observations, code) {
  const filtered = observations.filter(obs => 
    obs.code?.coding?.some(coding => coding.code === code)
  );
  return filtered.length > 0 ? filtered[0] : null;
}

// Common vital sign codes
export const VITAL_CODES = {
  BLOOD_PRESSURE_SYSTOLIC: '8480-6',
  BLOOD_PRESSURE_DIASTOLIC: '8462-4',
  HEART_RATE: '8867-4',
  BODY_TEMPERATURE: '8310-5',
  RESPIRATORY_RATE: '9279-1',
  OXYGEN_SATURATION: '2708-6',
  BODY_WEIGHT: '29463-7',
  BODY_HEIGHT: '8302-2',
  BMI: '39156-5'
};

// ---------- Risk Assessment ----------

export function calculateRiskLevel(patient, conditions, vitals) {
  let riskScore = 0;
  const riskFactors = [];

  // Age factor
  if (patient.birthDate) {
    const age = new Date().getFullYear() - new Date(patient.birthDate).getFullYear();
    if (age > 65) {
      riskScore += 2;
      riskFactors.push('Age > 65');
    } else if (age > 50) {
      riskScore += 1;
      riskFactors.push('Age > 50');
    }
  }

  // Chronic conditions
  const highRiskConditions = [
    'diabetes', 'hypertension', 'heart', 'cardiac', 'copd', 'asthma', 'kidney', 'cancer'
  ];
  
  conditions.forEach(condition => {
    const conditionText = (condition.code?.text || '').toLowerCase();
    if (highRiskConditions.some(risk => conditionText.includes(risk))) {
      riskScore += 1;
      riskFactors.push(condition.code?.text || 'Chronic condition');
    }
  });

  // Vital signs
  const latestBP = getLatestVital(vitals, VITAL_CODES.BLOOD_PRESSURE_SYSTOLIC);
  if (latestBP) {
    const systolic = extractVitalValue(latestBP);
    if (systolic && systolic.value > 140) {
      riskScore += 1;
      riskFactors.push('Hypertension');
    }
  }

  // Determine risk level
  let level = 'low';
  if (riskScore >= 4) level = 'high';
  else if (riskScore >= 2) level = 'medium';

  return { level, score: riskScore, factors: riskFactors };
}

// ---------- Emergency Protocols ----------

export function getEmergencyProtocols(conditions, allergies) {
  const protocols = [];

  // Check for diabetes
  if (conditions.some(c => c.code?.text?.toLowerCase().includes('diabetes'))) {
    protocols.push({
      condition: 'Diabetes Emergency',
      protocol: 'Check blood glucose. If <70mg/dL give glucose tablets. If >400mg/dL seek immediate medical attention.',
      medications: ['Glucose tablets', 'Insulin (if prescribed)'],
      contacts: [
        { name: 'Emergency Services', phone: '000', role: 'Emergency' },
        { name: 'Endocrinologist', phone: 'Contact via EHR', role: 'Specialist' }
      ]
    });
  }

  // Check for heart conditions
  if (conditions.some(c => c.code?.text?.toLowerCase().includes('heart'))) {
    protocols.push({
      condition: 'Cardiac Emergency',
      protocol: 'Call 000 immediately. If conscious, give aspirin if not allergic. Use nitroglycerin if prescribed.',
      medications: ['Aspirin 325mg', 'Nitroglycerin (if prescribed)'],
      contacts: [
        { name: 'Emergency Services', phone: '000', role: 'Emergency' },
        { name: 'Cardiologist', phone: 'Contact via EHR', role: 'Specialist' }
      ]
    });
  }

  // Check for severe allergies
  if (allergies && allergies.length > 0) {
    protocols.push({
      condition: 'Allergic Reaction',
      protocol: 'Avoid known allergens. For severe reaction, use EpiPen and call 000.',
      medications: ['EpiPen (if prescribed)', 'Antihistamine'],
      contacts: [
        { name: 'Emergency Services', phone: '000', role: 'Emergency' }
      ]
    });
  }

  return protocols;
}

// ---------- Data Formatting ----------

export function formatPatientSummary(patient, conditions, medications, vitals) {
  const age = patient.birthDate ? 
    new Date().getFullYear() - new Date(patient.birthDate).getFullYear() : 
    'Unknown';

  const activeConditions = conditions.filter(c => 
    c.clinicalStatus?.coding?.[0]?.code === 'active'
  ).map(c => c.code?.text || 'Unknown condition');

  const activeMedications = medications.filter(m => 
    m.status === 'active'
  ).map(m => ({
    name: m.medicationCodeableConcept?.text || 'Unknown medication',
    dosage: m.dosageInstruction?.[0]?.text || 'As prescribed'
  }));

  const latestVitals = {
    bloodPressure: getLatestVital(vitals, VITAL_CODES.BLOOD_PRESSURE_SYSTOLIC),
    heartRate: getLatestVital(vitals, VITAL_CODES.HEART_RATE),
    temperature: getLatestVital(vitals, VITAL_CODES.BODY_TEMPERATURE),
    weight: getLatestVital(vitals, VITAL_CODES.BODY_WEIGHT)
  };

  return {
    name: patient.name?.[0] ? 
      `${patient.name[0].given?.join(' ')} ${patient.name[0].family}` : 
      'Unknown Patient',
    age,
    gender: patient.gender || 'Unknown',
    conditions: activeConditions,
    medications: activeMedications,
    vitals: latestVitals,
    lastUpdated: new Date().toISOString()
  };
}

// Default export for compatibility
export default {
  smartAuthorize,
  getClient,
  getUserInfo,
  getPatient,
  getEncounters,
  getConditions,
  getMedicationRequests,
  getObservations,
  getVitalSigns,
  getLabResults,
  toLocalTime,
  getBrisbaneTime,
  extractVitalValue,
  getLatestVital,
  calculateRiskLevel,
  getEmergencyProtocols,
  formatPatientSummary,
  VITAL_CODES
};
