import axios from 'axios';

const API = axios.create({
  baseURL: (process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development'
    ? 'http://localhost:8080' : '')).replace(/\/+$/, ''),
});

// ─── Attach JWT token to every request ───────────────────────────────
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Handle 401 globally ─────────────────────────────────────────────
API.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401 && !error.config?.url?.startsWith('/api/auth/')) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
);

// ════════════════════════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════════════════════════

// Existing
export const registerPatient = (data) =>
    API.post('/api/auth/register', data);

export const loginUser = (data) =>
    API.post('/api/auth/login', data);

// NEW
export const verifyEmail = (email, otp) =>
    API.post('/api/auth/verify-email', { email, otp });

export const resendOtp = (email) =>
    API.post('/api/auth/resend-otp', { email });

export const forgotPassword = (email) =>
    API.post('/api/auth/forgot-password', { email });

export const resetPassword = (email, otp, newPassword) =>
    API.post('/api/auth/reset-password', { email, otp, newPassword });

// ════════════════════════════════════════════════════════════════════
// DOCTORS
// ════════════════════════════════════════════════════════════════════

// Existing
export const getDoctors = (params) =>
    API.get('/api/doctors', { params });

export const getDoctorById = (id) =>
    API.get(`/api/doctors/${id}`);

export const searchDoctors = (keyword) =>
    API.get('/api/doctors/search', { params: { keyword } });

export const getDoctorsBySpecialization = (name) =>
    API.get('/api/doctors/specialization', { params: { name } });

export const getAvailableSlots = (doctorId, date) =>
    API.get(`/api/doctors/${doctorId}/available-slots`, { params: { date } });

// ════════════════════════════════════════════════════════════════════
// HOSPITALS
// ════════════════════════════════════════════════════════════════════

// Existing
export const getHospitals = () =>
    API.get('/api/hospitals');

export const getHospitalById = (id) =>
    API.get(`/api/hospitals/${id}`);

export const searchHospitals = (keyword) =>
    API.get('/api/hospitals/search', { params: { keyword } });

// ════════════════════════════════════════════════════════════════════
// APPOINTMENTS
// ════════════════════════════════════════════════════════════════════

// Existing
export const bookAppointment = (data) =>
    API.post('/api/appointments', data);

export const getMyAppointments = () =>
    API.get('/api/appointments/my');

export const getAppointmentsByPatient = (patientId) =>
    API.get(`/api/appointments/patient/${patientId}`);

export const cancelAppointment = (id) =>
    API.put(`/api/appointments/${id}/cancel`);

export const updateAppointmentStatus = (id, status) =>
    API.put(`/api/appointments/${id}/status`, { status });

export const deleteAppointment = (id) =>
    API.delete(`/api/appointments/${id}`);

// NEW - Doctor appointments
export const getDoctorAppointments = () =>
    API.get('/api/appointments/doctor/my');

export const markAppointmentSeen = (id) =>
    API.put(`/api/appointments/${id}/seen`);

export const markAppointmentCompleted = (id) =>
    API.put(`/api/appointments/${id}/status`, { status: 'COMPLETED' });

// ════════════════════════════════════════════════════════════════════
// SEARCH
// ════════════════════════════════════════════════════════════════════

// Existing
export const getSearchSuggestions = (q) =>
    API.get('/api/search/suggestions', { params: { q } });

export const globalSearch = (q) =>
    API.get('/api/search', { params: { q } });

// ════════════════════════════════════════════════════════════════════
// ADMIN
// ════════════════════════════════════════════════════════════════════

// Existing
export const getDashboard = () =>
    API.get('/api/admin/dashboard');

export const getAllPatients = () =>
    API.get('/api/admin/patients');

export const getAllAppointments = () =>
    API.get('/api/admin/appointments');

// NEW - Admin doctor management
export const adminGetAllDoctors = () =>
    API.get('/api/admin/doctors');

export const adminCreateDoctor = (data) =>
    API.post('/api/admin/doctors', data);

export const adminUpdateDoctor = (id, data) =>
    API.put(`/api/admin/doctors/${id}`, data);

export const adminDeleteDoctor = (id) =>
    API.delete(`/api/admin/doctors/${id}`);
// ════════════════════════════════════════════════════════════════════
// BACKWARD COMPATIBILITY — original grouped API exports
// ════════════════════════════════════════════════════════════════════

export const authAPI = {
    register: registerPatient,
    login: loginUser,
    verifyEmail: verifyEmail,
    resendOtp: resendOtp,
    forgotPassword: forgotPassword,
    resetPassword: resetPassword,
};

export const doctorAPI = {
    getAll: getDoctors,
    getById: getDoctorById,
    search: searchDoctors,
    getBySpecialization: getDoctorsBySpecialization,
    getAvailableSlots: getAvailableSlots,
};

export const hospitalAPI = {
    getAll: getHospitals,
    create: data => API.post('/api/hospitals', data),
    update: (id, data) => API.put('/api/hospitals/' + id, data),
    remove: id => API.delete('/api/hospitals/' + id),
    getById: getHospitalById,
    search: searchHospitals,
};

export const appointmentAPI = {
    book: bookAppointment,
    getMine: getMyAppointments,
    getByPatient: getAppointmentsByPatient,
    cancel: cancelAppointment,
    updateStatus: updateAppointmentStatus,
    delete: deleteAppointment,
};

export const searchAPI = {
    suggestions: getSearchSuggestions,
    global: globalSearch,
};
