import HospitalManager, { ScheduleFields } from '../components/HospitalManager';
import React, { useState, useEffect } from 'react';
import {
  hospitalAPI, getDashboard, getAllPatients, getAllAppointments,
  adminGetAllDoctors, adminCreateDoctor,
  adminUpdateDoctor, adminDeleteDoctor,
  updateAppointmentStatus, deleteAppointment
} from '../services/api';
import './AdminDashboard.css';

function AdminDashboard() {
  // ─── Tab state ────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('dashboard');

  // ─── Data state ───────────────────────────────────────────────
  const [stats, setStats] = useState({});
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const fetchHospitals = async () => {
    try { setHospitals((await hospitalAPI.getAll()).data); }
    catch { console.error('Hospitals unavailable'); }
  };
  const [doctors, setDoctors] = useState([]);

  // ─── Add Doctor form ──────────────────────────────────────────
  const [newDoctor, setNewDoctor] = useState({
    name: '', specialization: '', experience: '',
    availableDays: '', workingHours: '', availableTimeSlots: '09:00, 09:30, 10:00',
    email: '', password: '', hospitalId: ''
  });

  // ─── Edit Doctor modal ────────────────────────────────────────
  const [editDoctor, setEditDoctor] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [showEditModal, setShowEditModal] = useState(false);

  // ─── Shared state ─────────────────────────────────────────────
  const [message, setMessage] = useState({ text: '', type: '' });
  const [loading, setLoading] = useState(false);

  // ─── Show message helper ──────────────────────────────────────
  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  useEffect(() => {
    fetchDashboard();
    fetchHospitals();
  }, []);

  // ─── Fetch functions ──────────────────────────────────────────
  const fetchDashboard = async () => {
    try {
      const res = await getDashboard();
      setStats(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPatients = async () => {
    try {
      const res = await getAllPatients();
      setPatients(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAppointments = async () => {
    try {
      const res = await getAllAppointments();
      setAppointments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await adminGetAllDoctors();
      setDoctors(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // ─── Tab change ───────────────────────────────────────────────
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'dashboard') fetchDashboard();
    if (tab === 'patients') fetchPatients();
    if (tab === 'appointments') fetchAppointments();
    if (tab === 'doctors') fetchDoctors();
  };

  // ─── Add Doctor ───────────────────────────────────────────────
  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await adminCreateDoctor({
        name: newDoctor.name,
        specialization: newDoctor.specialization,
        experience: parseInt(newDoctor.experience),
        availableDays: newDoctor.availableDays
            .split(',').map(d => d.trim()).filter(d => d),
        availableTimeSlots: newDoctor.availableTimeSlots.split(',').map(t=>t.trim()).filter(Boolean),
        workingHours: newDoctor.workingHours,
        email: newDoctor.email || null,
        password: newDoctor.password || null,
        hospitalId: newDoctor.hospitalId || null,
      });
      showMessage('✅ Doctor added successfully!');
      setNewDoctor({
        name: '', specialization: '', experience: '',
        availableDays: '', workingHours: '', availableTimeSlots: '09:00, 09:30, 10:00',
        email: '', password: '', hospitalId: ''
      });
      fetchDoctors();
      fetchDashboard();
    } catch (err) {
      showMessage(
          '❌ ' + (err.response?.data?.error || 'Failed to add doctor.'),
          'error'
      );
    } finally {
      setLoading(false);
    }
  };

  // ─── Open Edit Modal ──────────────────────────────────────────
  const handleEditOpen = (doctor) => {
    setEditDoctor(doctor);
    setEditForm({
      name: doctor.name || '',
      specialization: doctor.specialization || '',
      experience: doctor.experience || '',
      availableDays: doctor.availableDays?.join(', ') || '',
      availableTimeSlots: doctor.availableTimeSlots?.join(', ') || '',
      workingHours: doctor.workingHours || '',
      email: doctor.email || '',
      password: '', // blank — only fill to reset
      hospitalId: doctor.hospitalId || '',
    });
    setShowEditModal(true);
  };

  // ─── Save Edit ────────────────────────────────────────────────
  const handleEditSave = async () => {
    setLoading(true);
    try {
      const payload = {
        name: editForm.name,
        specialization: editForm.specialization,
        experience: parseInt(editForm.experience),
        availableDays: editForm.availableDays
            .split(',').map(d => d.trim()).filter(d => d),
        availableTimeSlots: editForm.availableTimeSlots.split(',').map(t=>t.trim()).filter(Boolean),
        workingHours: editForm.workingHours,
        email: editForm.email || null,
        hospitalId: editForm.hospitalId || null,
      };

      // Only include password if admin typed a new one
      if (editForm.password && editForm.password.trim() !== '') {
        payload.password = editForm.password;
      }

      await adminUpdateDoctor(editDoctor.id, payload);
      showMessage('✅ Doctor updated successfully!');
      setShowEditModal(false);
      fetchDoctors();
    } catch (err) {
      showMessage(
          '❌ ' + (err.response?.data?.error || 'Update failed.'),
          'error'
      );
    } finally {
      setLoading(false);
    }
  };

  // ─── Delete Doctor ────────────────────────────────────────────
  const handleDeleteDoctor = async (id) => {
    if (!window.confirm('Are you sure you want to delete this doctor?')) return;
    try {
      await adminDeleteDoctor(id);
      showMessage('✅ Doctor deleted!');
      fetchDoctors();
      fetchDashboard();
    } catch (err) {
      showMessage(err.response?.data?.error || '❌ Delete failed.', 'error');
    }
  };

  // ─── Appointment status update ────────────────────────────────
  const handleStatusUpdate = async (id, status) => {
    try {
      await updateAppointmentStatus(id, status);
      showMessage('✅ Status updated!');
      fetchAppointments();
    } catch (err) {
      showMessage('❌ Update failed.', 'error');
    }
  };

  // ─── Delete appointment ───────────────────────────────────────
  const handleDeleteAppointment = async (id) => {
    if (!window.confirm('Delete this appointment?')) return;
    try {
      await deleteAppointment(id);
      showMessage('✅ Appointment deleted!');
      fetchAppointments();
    } catch (err) {
      showMessage('❌ Delete failed.', 'error');
    }
  };

  const statusColor = (status) => {
    switch (status) {
      case 'CONFIRMED': return '#27ae60';
      case 'COMPLETED': return '#2980b9';
      case 'CANCELLED': return '#e74c3c';
      default: return '#f39c12';
    }
  };

  return (
      <div className="admin-container">
        <h2 className="admin-title">⚙️ Admin Dashboard</h2>

        {/* ── Tabs ── */}
        <div className="admin-tabs">
          {['dashboard', 'hospitals', 'doctors', 'patients', 'appointments'].map(tab => (
              <button
                  key={tab}
                  className={activeTab === tab
                      ? 'admin-tab active' : 'admin-tab'}
                  onClick={() => handleTabChange(tab)}>
                {tab === 'dashboard' && '📊 '}
                {tab === 'doctors' && '👨‍⚕️ '}
                {tab === 'patients' && '👥 '}
                {tab === 'appointments' && '📅 '}
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
          ))}
        </div>

        {activeTab === 'hospitals' && <HospitalManager styles={styles} hospitals={hospitals}
             refresh={fetchHospitals} notify={showMessage} />}
        {/* ── Message ── */}
        {message.text && (
            <div style={{
              ...styles.message,
              backgroundColor: message.type === 'error' ? '#ffebee' : '#e8f5e9',
              color: message.type === 'error' ? '#c62828' : '#2e7d32',
              border: `1px solid ${message.type === 'error' ? '#ef9a9a' : '#a5d6a7'}`
            }}>
              {message.text}
            </div>
        )}

        {/* ════════════════════════════════════
                DASHBOARD TAB
            ════════════════════════════════════ */}
        {activeTab === 'dashboard' && (
            <div style={styles.statsGrid}>
              {[
                { label: 'Total Patients', value: stats.totalPatients, icon: '👥' },
                { label: 'Total Doctors', value: stats.totalDoctors, icon: '👨‍⚕️' },
                { label: 'Total Hospitals', value: stats.totalHospitals, icon: '🏥' },
                { label: 'Total Appointments', value: stats.totalAppointments, icon: '📅' },
                { label: 'Pending', value: stats.pendingAppointments, icon: '⏳' },
                { label: 'Confirmed', value: stats.confirmedAppointments, icon: '✅' },
                { label: 'Completed', value: stats.completedAppointments, icon: '🎉' },
              ].map((s) => (
                  <div key={s.label} style={styles.statCard}>
                    <div style={styles.statIcon}>{s.icon}</div>
                    <div style={styles.statNumber}>{s.value ?? '—'}</div>
                    <div style={styles.statLabel}>{s.label}</div>
                  </div>
              ))}
            </div>
        )}

        {/* ════════════════════════════════════
                DOCTORS TAB
            ════════════════════════════════════ */}
        {activeTab === 'doctors' && (
            <div>
              {/* ── Add Doctor Form ── */}
              <div style={styles.formCard}>
                <h3 style={styles.formTitle}>➕ Add New Doctor</h3>
                <form onSubmit={handleAddDoctor} style={styles.form}>
                  <div style={styles.formGrid}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Full Name *</label>
                      <input style={styles.input}
                             type="text" placeholder="Dr. Kumar"
                             value={newDoctor.name}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, name: e.target.value
                             })}
                             required />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>Specialization *</label>
                      <input style={styles.input}
                             type="text" placeholder="Cardiology"
                             value={newDoctor.specialization}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, specialization: e.target.value
                             })}
                             required />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>Experience (years) *</label>
                      <input style={styles.input}
                             type="number" placeholder="10"
                             value={newDoctor.experience}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, experience: e.target.value
                             })}
                             required />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>Available Days *</label>
                      <input style={styles.input}
                             type="text"
                             placeholder="Mon, Tue, Wed"
                             value={newDoctor.availableDays}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, availableDays: e.target.value
                             })}
                             required />
                    </div>

                    <ScheduleFields styles={styles} hospitals={hospitals} form={newDoctor} update={setNewDoctor} />
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Working Hours</label>
                      <input style={styles.input}
                             type="text"
                             placeholder="09:00 AM - 01:00 PM"
                             value={newDoctor.workingHours}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, workingHours: e.target.value
                             })} />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>
                        Login Email
                        <span style={styles.optionalBadge}>
                                            for doctor login
                                        </span>
                      </label>
                      <input style={styles.input}
                             type="email"
                             placeholder="doctor@hospital.com"
                             value={newDoctor.email}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, email: e.target.value
                             })} />
                    </div>

                    <div style={styles.formGroup}>
                      <label style={styles.label}>
                        Login Password
                        <span style={styles.optionalBadge}>
                                            for doctor login
                                        </span>
                      </label>
                      <input style={styles.input}
                             type="password"
                             placeholder="Min 6 characters"
                             value={newDoctor.password}
                             onChange={(e) => setNewDoctor({
                               ...newDoctor, password: e.target.value
                             })} />
                    </div>
                  </div>

                  <button
                      type="submit"
                      style={styles.addBtn}
                      disabled={loading}>
                    {loading ? 'Adding...' : '➕ Add Doctor'}
                  </button>
                </form>
              </div>

              {/* ── Doctors List ── */}
              <div style={styles.tableCard}>
                <h3 style={styles.formTitle}>
                  👨‍⚕️ All Doctors ({doctors.length})
                </h3>
                <div style={styles.tableWrapper}>
                  <table style={styles.table}>
                    <thead>
                    <tr>
                      {['Name', 'Specialization', 'Experience',
                        'Available Days', 'Login Email',
                        'Actions'].map(h => (
                          <th key={h} style={styles.th}>{h}</th>
                      ))}
                    </tr>
                    </thead>
                    <tbody>
                    {doctors.map((d) => (
                        <tr key={d.id} style={styles.tr}>
                          <td style={styles.td}>
                            <strong>Dr. {d.name}</strong>
                          </td>
                          <td style={styles.td}>
                            {d.specialization}
                          </td>
                          <td style={styles.td}>
                            {d.experience} yrs
                          </td>
                          <td style={styles.td}>
                            {d.availableDays?.join(', ')}
                          </td>
                          <td style={styles.td}>
                            {d.email ? (
                                <span style={styles.emailBadge}>
                                                        ✅ {d.email}
                                                    </span>
                            ) : (
                                <span style={styles.noEmailBadge}>
                                                        ⚠️ Not set
                                                    </span>
                            )}
                          </td>
                          <td style={styles.td}>
                            <button
                                style={styles.editBtn}
                                onClick={() => handleEditOpen(d)}>
                              ✏️ Edit
                            </button>
                            <button
                                style={styles.deleteBtn}
                                onClick={() =>
                                    handleDeleteDoctor(d.id)}>
                              🗑️ Delete
                            </button>
                          </td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
        )}

        {/* ════════════════════════════════════
                PATIENTS TAB
            ════════════════════════════════════ */}
        {activeTab === 'patients' && (
            <div style={styles.tableCard}>
              <h3 style={styles.formTitle}>
                👥 All Patients ({patients.length})
              </h3>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                  <tr>
                    {['Name', 'Email', 'Phone', 'Age',
                      'Verified'].map(h => (
                        <th key={h} style={styles.th}>{h}</th>
                    ))}
                  </tr>
                  </thead>
                  <tbody>
                  {patients.map((p) => (
                      <tr key={p.id} style={styles.tr}>
                        <td style={styles.td}>{p.name}</td>
                        <td style={styles.td}>{p.email}</td>
                        <td style={styles.td}>
                          {p.phone || '—'}
                        </td>
                        <td style={styles.td}>
                          {p.age || '—'}
                        </td>
                        <td style={styles.td}>
                          {p.emailVerified ? (
                              <span style={styles.verifiedBadge}>
                                                    ✅ Verified
                                                </span>
                          ) : (
                              <span style={styles.unverifiedBadge}>
                                                    ⏳ Pending
                                                </span>
                          )}
                        </td>
                      </tr>
                  ))}
                  </tbody>
                </table>
              </div>
            </div>
        )}

        {/* ════════════════════════════════════
                APPOINTMENTS TAB
            ════════════════════════════════════ */}
        {activeTab === 'appointments' && (
            <div style={styles.tableCard}>
              <h3 style={styles.formTitle}>
                📅 All Appointments ({appointments.length})
              </h3>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                  <tr>
                    {['Patient', 'Doctor', 'Hospital',
                      'Date', 'Time', 'Token',
                      'Status', 'Actions'].map(h => (
                        <th key={h} style={styles.th}>{h}</th>
                    ))}
                  </tr>
                  </thead>
                  <tbody>
                  {appointments.map((a) => (
                      <tr key={a.id} style={styles.tr}>
                        <td style={styles.td}>
                          <strong>{a.patientName}</strong>
                          <br />
                          <small style={{ color: '#757575' }}>
                            {a.patientEmail}
                          </small>
                        </td>
                        <td style={styles.td}>
                          Dr. {a.doctorName}
                          <br />
                          <small style={{ color: '#757575' }}>
                            {a.doctorSpecialization}
                          </small>
                        </td>
                        <td style={styles.td}>
                          {a.hospitalName || '—'}
                        </td>
                        <td style={styles.td}>
                          {a.appointmentDate}
                        </td>
                        <td style={styles.td}>
                          {a.appointmentTime}
                        </td>
                        <td style={styles.td}>
                          <strong style={{ color: '#1a73e8' }}>
                            #{a.tokenNumber}
                          </strong>
                        </td>
                        <td style={styles.td}>
                                            <span style={{
                                              color: statusColor(a.status),
                                              fontWeight: '600'
                                            }}>
                                                {a.status}
                                            </span>
                        </td>
                        <td style={styles.td}>
                          {a.status === 'PENDING' && <button style={styles.completeBtn} onClick={()=>handleStatusUpdate(a.id,'CONFIRMED')}>Confirm</button>}
                        {a.status !== 'COMPLETED' &&
                              a.status !== 'CANCELLED' && (
                                  <button
                                      style={styles.completeBtn}
                                      onClick={() =>
                                          handleStatusUpdate(
                                              a.id, 'COMPLETED')}>
                                    ✅
                                  </button>
                              )}
                          {a.status !== 'COMPLETED' && a.status !== 'CANCELLED' && (
                              <button
                                  style={styles.cancelBtn}
                                  onClick={() =>
                                      handleStatusUpdate(
                                          a.id, 'CANCELLED')}>
                                ❌
                              </button>
                          )}
                          <button
                              style={styles.deleteSmBtn}
                              onClick={() =>
                                  handleDeleteAppointment(a.id)}>
                            🗑️
                          </button>
                        </td>
                      </tr>
                  ))}
                  </tbody>
                </table>
              </div>
            </div>
        )}

        {/* ════════════════════════════════════
                EDIT DOCTOR MODAL
            ════════════════════════════════════ */}
        {showEditModal && editDoctor && (
            <div style={styles.modalOverlay}>
              <div style={styles.modal}>
                <h3 style={styles.modalTitle}>
                  ✏️ Edit Doctor — Dr. {editDoctor.name}
                </h3>

                <div style={styles.formGrid}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Full Name</label>
                    <input style={styles.input}
                           type="text"
                           value={editForm.name}
                           onChange={(e) => setEditForm({
                             ...editForm, name: e.target.value
                           })} />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Specialization</label>
                    <input style={styles.input}
                           type="text"
                           value={editForm.specialization}
                           onChange={(e) => setEditForm({
                             ...editForm, specialization: e.target.value
                           })} />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Experience (years)</label>
                    <input style={styles.input}
                           type="number"
                           value={editForm.experience}
                           onChange={(e) => setEditForm({
                             ...editForm, experience: e.target.value
                           })} />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Available Days</label>
                    <input style={styles.input}
                           type="text"
                           placeholder="Mon, Tue, Wed"
                           value={editForm.availableDays}
                           onChange={(e) => setEditForm({
                             ...editForm, availableDays: e.target.value
                           })} />
                  </div>

                  <ScheduleFields styles={styles} hospitals={hospitals} form={editForm} update={setEditForm} />
                    <div style={styles.formGroup}>
                    <label style={styles.label}>Working Hours</label>
                    <input style={styles.input}
                           type="text"
                           placeholder="09:00 AM - 01:00 PM"
                           value={editForm.workingHours}
                           onChange={(e) => setEditForm({
                             ...editForm, workingHours: e.target.value
                           })} />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Login Email</label>
                    <input style={styles.input}
                           type="email"
                           value={editForm.email}
                           onChange={(e) => setEditForm({
                             ...editForm, email: e.target.value
                           })} />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      New Password
                      <span style={styles.optionalBadge}>
                                        leave blank to keep current
                                    </span>
                    </label>
                    <input style={styles.input}
                           type="password"
                           placeholder="Enter new password to reset"
                           value={editForm.password}
                           onChange={(e) => setEditForm({
                             ...editForm, password: e.target.value
                           })} />
                  </div>
                </div>

                <div style={styles.modalButtons}>
                  <button
                      style={styles.saveBtn}
                      onClick={handleEditSave}
                      disabled={loading}>
                    {loading ? 'Saving...' : '💾 Save Changes'}
                  </button>
                  <button
                      style={styles.cancelModalBtn}
                      onClick={() => {
                        setShowEditModal(false);
                        setEditForm({});
                      }}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}

const styles = {
  message: {
    padding: '12px 16px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontSize: '14px',
    fontWeight: '500',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '20px',
    marginTop: '20px',
  },
  statCard: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    textAlign: 'center',
  },
  statIcon: { fontSize: '28px', marginBottom: '8px' },
  statNumber: {
    fontSize: '32px',
    fontWeight: '700',
    color: '#1a73e8',
  },
  statLabel: {
    fontSize: '12px',
    color: '#757575',
    marginTop: '4px',
  },
  formCard: {
    backgroundColor: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    marginBottom: '24px',
  },
  tableCard: {
    backgroundColor: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
  },
  formTitle: {
    color: '#1a73e8',
    marginBottom: '20px',
    marginTop: '0',
    fontSize: '18px',
  },
  form: { width: '100%' },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '16px',
    marginBottom: '20px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#424242',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  input: {
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid #e0e0e0',
    fontSize: '14px',
    outline: 'none',
  },
  optionalBadge: {
    fontSize: '11px',
    backgroundColor: '#e3f2fd',
    color: '#1565c0',
    padding: '2px 6px',
    borderRadius: '4px',
    fontWeight: '400',
  },
  addBtn: {
    padding: '12px 24px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '15px',
    fontWeight: '600',
  },
  tableWrapper: { overflowX: 'auto' },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    padding: '12px 16px',
    backgroundColor: '#1a73e8',
    color: 'white',
    textAlign: 'left',
    fontSize: '13px',
    fontWeight: '600',
    whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid #f0f0f0' },
  td: {
    padding: '12px 16px',
    fontSize: '14px',
    color: '#212121',
    verticalAlign: 'middle',
  },
  emailBadge: {
    fontSize: '12px',
    color: '#2e7d32',
    backgroundColor: '#e8f5e9',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  noEmailBadge: {
    fontSize: '12px',
    color: '#e65100',
    backgroundColor: '#fff3e0',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  verifiedBadge: {
    fontSize: '12px',
    color: '#2e7d32',
    backgroundColor: '#e8f5e9',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  unverifiedBadge: {
    fontSize: '12px',
    color: '#e65100',
    backgroundColor: '#fff3e0',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  editBtn: {
    padding: '6px 12px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
    marginRight: '6px',
  },
  deleteBtn: {
    padding: '6px 12px',
    backgroundColor: '#e53935',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  completeBtn: {
    padding: '6px 10px',
    backgroundColor: '#43a047',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
    marginRight: '4px',
  },
  cancelBtn: {
    padding: '6px 10px',
    backgroundColor: '#e53935',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
    marginRight: '4px',
  },
  deleteSmBtn: {
    padding: '6px 10px',
    backgroundColor: '#757575',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0, left: 0,
    width: '100%', height: '100%',
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: 'white',
    padding: '30px',
    borderRadius: '12px',
    width: '90%',
    maxWidth: '700px',
    maxHeight: '90vh',
    overflowY: 'auto',
    boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  },
  modalTitle: {
    color: '#1a73e8',
    marginTop: '0',
    marginBottom: '20px',
    fontSize: '18px',
  },
  modalButtons: {
    display: 'flex',
    gap: '12px',
    marginTop: '20px',
  },
  saveBtn: {
    flex: 1,
    padding: '12px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '15px',
    fontWeight: '600',
  },
  cancelModalBtn: {
    flex: 1,
    padding: '12px',
    backgroundColor: 'transparent',
    color: '#757575',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '15px',
  },
};

export default AdminDashboard;
