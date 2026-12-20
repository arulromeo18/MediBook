import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    getDoctorAppointments,
    markAppointmentSeen,
    markAppointmentCompleted
} from '../services/api';
import { useAuth } from '../context/AuthContext';

function DoctorDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    // ─── State ────────────────────────────────────────────────────
    const [appointments, setAppointments] = useState([]);
    const [activeTab, setActiveTab] = useState('all');
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState({ text: '', type: '' });

    // ─── Show message helper ──────────────────────────────────────
    const showMessage = (text, type = 'success') => {
        setMessage({ text, type });
        setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    };

    // ─── Fetch appointments ───────────────────────────────────────
    useEffect(() => {
        fetchAppointments();
    }, []);

    const fetchAppointments = async () => {
        setLoading(true);
        try {
            const res = await getDoctorAppointments();
            setAppointments(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // ─── Mark appointment as seen ─────────────────────────────────
    const handleMarkSeen = async (id) => {
        try {
            await markAppointmentSeen(id);
            setAppointments(prev =>
                prev.map(a => a.id === id
                    ? { ...a, isNewForDoctor: false }
                    : a
                )
            );
        } catch (err) {
            console.error(err);
        }
    };

    // ─── Mark appointment as completed ───────────────────────────
    const handleComplete = async (id) => {
        if (!window.confirm('Mark this appointment as completed?')) return;
        try {
            await markAppointmentCompleted(id);
            showMessage('✅ Appointment marked as completed!');
            fetchAppointments();
        } catch (err) {
            showMessage('❌ Failed to update status.', 'error');
        }
    };

    // ─── Filter appointments by tab ───────────────────────────────
    const filtered = appointments.filter(a => {
        if (activeTab === 'all') return true;
        if (activeTab === 'new') return a.isNewForDoctor;
        if (activeTab === 'pending') return a.status === 'PENDING';
        if (activeTab === 'confirmed') return a.status === 'CONFIRMED';
        if (activeTab === 'completed') return a.status === 'COMPLETED';
        if (activeTab === 'cancelled') return a.status === 'CANCELLED';
        return true;
    });

    // ─── Count new appointments ───────────────────────────────────
    const newCount = appointments.filter(a => a.isNewForDoctor).length;

    // ─── Status color ─────────────────────────────────────────────
    const statusColor = (status) => {
        switch (status) {
            case 'CONFIRMED': return '#27ae60';
            case 'COMPLETED': return '#1a73e8';
            case 'CANCELLED': return '#e53935';
            default: return '#f57c00';
        }
    };

    // ─── Format date ──────────────────────────────────────────────
    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    return (
        <div style={styles.container}>

            {/* ── Header ── */}
            <div style={styles.header}>
                <div>
                    <h2 style={styles.title}>
                        👨‍⚕️ Doctor Portal
                    </h2>
                    <p style={styles.subtitle}>
                        Welcome, <strong>Dr. {user?.name}</strong>
                    </p>
                </div>
                <div style={styles.headerRight}>
                    <button type="button" className="btn" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
                    {newCount > 0 && (
                        <div style={styles.newBadgeHeader}>
                            🔔 {newCount} new appointment{newCount > 1 ? 's' : ''}
                        </div>
                    )}
                </div>
            </div>

            {/* ── Message ── */}
            {message.text && (
                <div style={{
                    ...styles.message,
                    backgroundColor: message.type === 'error'
                        ? '#ffebee' : '#e8f5e9',
                    color: message.type === 'error'
                        ? '#c62828' : '#2e7d32',
                    border: `1px solid ${message.type === 'error'
                        ? '#ef9a9a' : '#a5d6a7'}`
                }}>
                    {message.text}
                </div>
            )}

            {/* ── Stats Row ── */}
            <div style={styles.statsRow}>
                {[
                    {
                        label: 'Total',
                        value: appointments.length,
                        color: '#1a73e8',
                        bg: '#e3f2fd'
                    },
                    {
                        label: 'New',
                        value: newCount,
                        color: '#e53935',
                        bg: '#ffebee'
                    },
                    {
                        label: 'Pending',
                        value: appointments.filter(
                            a => a.status === 'PENDING').length,
                        color: '#f57c00',
                        bg: '#fff3e0'
                    },
                    {
                        label: 'Completed',
                        value: appointments.filter(
                            a => a.status === 'COMPLETED').length,
                        color: '#27ae60',
                        bg: '#e8f5e9'
                    },
                ].map(s => (
                    <div key={s.label} style={{
                        ...styles.statCard,
                        backgroundColor: s.bg,
                        borderLeft: `4px solid ${s.color}`
                    }}>
                        <div style={{
                            ...styles.statNumber,
                            color: s.color
                        }}>
                            {s.value}
                        </div>
                        <div style={styles.statLabel}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* ── Filter Tabs ── */}
            <div style={styles.tabs}>
                {[
                    { key: 'all', label: 'All' },
                    { key: 'new', label: `🔴 New (${newCount})` },
                    { key: 'pending', label: 'Pending' },
                    { key: 'confirmed', label: 'Confirmed' },
                    { key: 'completed', label: 'Completed' },
                    { key: 'cancelled', label: 'Cancelled' },
                ].map(tab => (
                    <button
                        key={tab.key}
                        style={activeTab === tab.key
                            ? styles.activeTab : styles.inactiveTab}
                        onClick={() => setActiveTab(tab.key)}>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* ── Appointments List ── */}
            {loading ? (
                <div style={styles.loading}>Loading appointments...</div>
            ) : filtered.length === 0 ? (
                <div style={styles.empty}>
                    <p>📭 No appointments found.</p>
                </div>
            ) : (
                <div style={styles.appointmentsList}>
                    {filtered.map((a) => (
                        <div
                            key={a.id}
                            style={{
                                ...styles.appointmentCard,
                                borderLeft: a.isNewForDoctor
                                    ? '4px solid #e53935'
                                    : '4px solid #e0e0e0',
                                backgroundColor: a.isNewForDoctor
                                    ? '#fff8f8' : 'white',
                            }}
                            onClick={() => {
                                if (a.isNewForDoctor) handleMarkSeen(a.id);
                            }}>

                            {/* ── Card Header ── */}
                            <div style={styles.cardHeader}>
                                <div style={styles.patientInfo}>
                                    <div style={styles.avatar}>
                                        {a.patientName?.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h4 style={styles.patientName}>
                                            {a.patientName}
                                            {a.isNewForDoctor && (
                                                <span style={styles.newBadge}>
                                                    NEW
                                                </span>
                                            )}
                                        </h4>
                                        <p style={styles.patientMeta}>
                                            Age: {a.patientAge || '—'} &nbsp;|&nbsp;
                                            📞 {a.patientPhone || '—'}
                                        </p>
                                    </div>
                                </div>
                                <div style={{
                                    ...styles.statusBadge,
                                    backgroundColor:
                                        statusColor(a.status) + '20',
                                    color: statusColor(a.status),
                                    border: `1px solid ${statusColor(a.status)}40`
                                }}>
                                    {a.status}
                                </div>
                            </div>

                            {/* ── Card Body ── */}
                            <div style={styles.cardBody}>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailIcon}>📅</span>
                                    <span>{formatDate(a.appointmentDate)}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailIcon}>🕐</span>
                                    <span>{a.appointmentTime}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailIcon}>🎫</span>
                                    <span>Token #{a.tokenNumber}</span>
                                </div>
                                <div style={styles.detailItem}>
                                    <span style={styles.detailIcon}>🏥</span>
                                    <span>{a.hospitalName || '—'}</span>
                                </div>
                            </div>

                            {/* ── Health Issue ── */}
                            {a.healthIssue && (
                                <div style={styles.healthIssue}>
                                    <span style={styles.detailIcon}>🩺</span>
                                    <strong>Issue: </strong>{a.healthIssue}
                                </div>
                            )}

                            {/* ── Patient Contact ── */}
                            <div style={styles.contactRow}>
                                <span style={{ color: '#757575', fontSize: '13px' }}>
                                    📧 {a.patientEmail}
                                </span>
                            </div>

                            {/* ── Actions ── */}
                            {a.status !== 'COMPLETED' &&
                                a.status !== 'CANCELLED' && (
                                    <div style={styles.cardActions}>
                                        <button
                                            style={styles.completeBtn}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleComplete(a.id);
                                            }}>
                                            ✅ Mark Completed
                                        </button>
                                    </div>
                                )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

const styles = {
    container: {
        padding: '30px',
        maxWidth: '1100px',
        margin: '0 auto',
        backgroundColor: '#f8f9fa',
        minHeight: '100vh',
    },
    header: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '24px',
    },
    title: {
        margin: '0 0 4px',
        color: '#1a73e8',
        fontSize: '26px',
    },
    subtitle: {
        margin: '0',
        color: '#757575',
        fontSize: '15px',
    },
    headerRight: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    newBadgeHeader: {
        backgroundColor: '#ffebee',
        color: '#e53935',
        padding: '8px 16px',
        borderRadius: '20px',
        fontSize: '14px',
        fontWeight: '600',
        border: '1px solid #ef9a9a',
    },
    message: {
        padding: '12px 16px',
        borderRadius: '8px',
        marginBottom: '20px',
        fontSize: '14px',
        fontWeight: '500',
    },
    statsRow: {
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '16px',
        marginBottom: '24px',
    },
    statCard: {
        padding: '16px 20px',
        borderRadius: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
    },
    statNumber: {
        fontSize: '28px',
        fontWeight: '700',
    },
    statLabel: {
        fontSize: '13px',
        color: '#757575',
    },
    tabs: {
        display: 'flex',
        gap: '8px',
        marginBottom: '20px',
        flexWrap: 'wrap',
    },
    activeTab: {
        padding: '8px 16px',
        backgroundColor: '#1a73e8',
        color: 'white',
        border: 'none',
        borderRadius: '20px',
        cursor: 'pointer',
        fontSize: '13px',
        fontWeight: '600',
    },
    inactiveTab: {
        padding: '8px 16px',
        backgroundColor: 'white',
        color: '#757575',
        border: '1px solid #e0e0e0',
        borderRadius: '20px',
        cursor: 'pointer',
        fontSize: '13px',
    },
    loading: {
        textAlign: 'center',
        padding: '40px',
        color: '#757575',
    },
    empty: {
        textAlign: 'center',
        padding: '40px',
        color: '#757575',
        backgroundColor: 'white',
        borderRadius: '12px',
    },
    appointmentsList: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
        gap: '16px',
    },
    appointmentCard: {
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '20px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
        cursor: 'pointer',
        transition: 'box-shadow 0.2s',
    },
    cardHeader: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: '16px',
    },
    patientInfo: {
        display: 'flex',
        gap: '12px',
        alignItems: 'center',
    },
    avatar: {
        width: '42px',
        height: '42px',
        borderRadius: '50%',
        backgroundColor: '#1a73e8',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '18px',
        fontWeight: '700',
        flexShrink: 0,
    },
    patientName: {
        margin: '0 0 4px',
        fontSize: '16px',
        color: '#212121',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
    },
    patientMeta: {
        margin: '0',
        fontSize: '12px',
        color: '#757575',
    },
    newBadge: {
        backgroundColor: '#e53935',
        color: 'white',
        fontSize: '10px',
        padding: '2px 7px',
        borderRadius: '10px',
        fontWeight: '700',
        letterSpacing: '0.5px',
    },
    statusBadge: {
        padding: '4px 12px',
        borderRadius: '12px',
        fontSize: '12px',
        fontWeight: '600',
        whiteSpace: 'nowrap',
    },
    cardBody: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '12px',
    },
    detailItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '13px',
        color: '#424242',
    },
    detailIcon: {
        fontSize: '14px',
    },
    healthIssue: {
        backgroundColor: '#f5f5f5',
        padding: '10px 12px',
        borderRadius: '6px',
        fontSize: '13px',
        color: '#424242',
        marginBottom: '10px',
        display: 'flex',
        gap: '6px',
        alignItems: 'flex-start',
    },
    contactRow: {
        marginBottom: '12px',
    },
    cardActions: {
        borderTop: '1px solid #f0f0f0',
        paddingTop: '12px',
        marginTop: '4px',
    },
    completeBtn: {
        width: '100%',
        padding: '10px',
        backgroundColor: '#27ae60',
        color: 'white',
        border: 'none',
        borderRadius: '8px',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: '600',
    },
};

export default DoctorDashboard;
