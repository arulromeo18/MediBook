import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { loginUser, forgotPassword, resetPassword } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AuthPages.css';

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // ─── Tab: 'patient' or 'doctor' ───────────────────────────────
  const [activeTab, setActiveTab] = useState('patient');

  // ─── View: 'login', 'forgot', 'otp', 'reset' ─────────────────
  const [view, setView] = useState('login');

  // ─── Login state ──────────────────────────────────────────────
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // ─── Forgot password state ────────────────────────────────────
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // ─── Shared state ─────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Unverified email state ───────────────────────────────────
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  const resetState = () => {
    setError('');
    setSuccess('');
    setEmail('');
    setPassword('');
    setUnverifiedEmail('');
    setForgotEmail('');
    setResetOtp('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  // ─── Handle Login ─────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await loginUser({ email, password });
      const { id, token, role, name, email: userEmail } = res.data;

      // Role check for tabs
      if (activeTab === 'doctor' && role !== 'ROLE_DOCTOR') {
        setError('This account is not a doctor account.');
        setLoading(false);
        return;
      }
      if (activeTab === 'patient' &&
          role !== 'ROLE_PATIENT' && role !== 'ROLE_ADMIN') {
        setError('Please use the Doctor login tab.');
        setLoading(false);
        return;
      }

      login({ id, role, name, email: userEmail }, token);

      // Redirect based on role
      if (role === 'ROLE_ADMIN') navigate('/admin');
      else if (role === 'ROLE_DOCTOR') navigate('/doctor/dashboard');
      else navigate('/');

    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Login failed';

      // Handle unverified email
      if (errorMsg === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(email);
        setError('Your email is not verified. Please verify to continue.');
      } else {
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  // ─── Handle Forgot Password — Send OTP ───────────────────────
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await forgotPassword(forgotEmail);
      setSuccess('OTP sent to your email!');
      setView('otp');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  // ─── Handle OTP Verification ──────────────────────────────────
  const handleOtpVerify = (e) => {
    e.preventDefault();
    setError('');

    if (resetOtp.length !== 6) {
      setError('Please enter the 6-digit OTP');
      return;
    }

    // Move to reset password view
    setView('reset');
  };

  // ─── Handle Reset Password ────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(forgotEmail, resetOtp, newPassword);
      setView('login');
      resetState();
      setSuccess('Password reset successful! Please login.');
    } catch (err) {
      setError(err.response?.data?.error || 'Reset failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="auth-container">
        <div className="auth-card">

          {/* ── Header ── */}
          <div className="auth-header">
            <h1>🏥 MediBook</h1>
            {view === 'login' && <p>Sign in to your account</p>}
            {view === 'forgot' && <p>Reset your password</p>}
            {view === 'otp' && <p>Enter OTP</p>}
            {view === 'reset' && <p>Set new password</p>}
          </div>

          {/* ── Error / Success ── */}
          {error && (
              <div className="auth-error">
                ❌ {error}
                {/* Show verify link if email not verified */}
                {unverifiedEmail && (
                    <span>
                                {' '}<Link
                        to="/register" state={{ verifyEmail: unverifiedEmail }}
                        style={{ color: '#1a73e8' }}>
                                    Verify now
                                </Link>
                            </span>
                )}
              </div>
          )}
          {success && (
              <div className="auth-success">
                ✅ {success}
              </div>
          )}

          {/* ════════════════════════════════════
                    LOGIN VIEW
                ════════════════════════════════════ */}
          {view === 'login' && (
              <>
                {/* ── Login Tabs ── */}
                <div style={styles.tabs}>
                  <button
                      style={activeTab === 'patient'
                          ? styles.activeTab : styles.inactiveTab}
                      onClick={() => {
                        setActiveTab('patient');
                        setError('');
                      }}>
                    🧑‍💼 Patient / Admin
                  </button>
                  <button
                      style={activeTab === 'doctor'
                          ? styles.activeTab : styles.inactiveTab}
                      onClick={() => {
                        setActiveTab('doctor');
                        setError('');
                      }}>
                    👨‍⚕️ Doctor
                  </button>
                </div>

                {/* ── Login Form ── */}
                <form onSubmit={handleLogin} className="auth-form">
                  <div className="form-group">
                    <label>Email Address</label>
                    <input
                        type="email"
                        placeholder={activeTab === 'doctor'
                            ? 'Enter your doctor email'
                            : 'Enter your email'}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                  </div>

                  <div className="form-group">
                    <label>Password</label>
                    <input
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                  </div>

                  {/* Forgot password — only for patient/admin */}
                  {activeTab === 'patient' && (
                      <div style={styles.forgotContainer}>
                        <button
                            type="button"
                            style={styles.forgotLink}
                            onClick={() => {
                              setView('forgot');
                              setError('');
                              setSuccess('');
                            }}>
                          Forgot Password?
                        </button>
                      </div>
                  )}

                  {/* Doctor contact admin note */}
                  {activeTab === 'doctor' && (
                      <div style={styles.doctorNote}>
                        🔑 Forgot your password? Please contact your
                        hospital administrator to reset it.
                      </div>
                  )}

                  <button
                      type="submit"
                      className="auth-button"
                      disabled={loading}>
                    {loading ? 'Signing in...' : 'Sign In'}
                  </button>

                  {activeTab === 'patient' && (
                      <p className="auth-switch">
                        Don't have an account?{' '}
                        <Link to="/register">Register here</Link>
                      </p>
                  )}
                </form>
              </>
          )}

          {/* ════════════════════════════════════
                    FORGOT PASSWORD VIEW
                ════════════════════════════════════ */}
          {view === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="auth-form">
                <div style={styles.infoBox}>
                  <p style={styles.infoText}>
                    Enter your registered email address.
                    We'll send you an OTP to reset your password.
                  </p>
                </div>

                <div className="form-group">
                  <label>Registered Email</label>
                  <input
                      type="email"
                      placeholder="Enter your email address"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                  />
                </div>

                <button
                    type="submit"
                    className="auth-button"
                    disabled={loading}>
                  {loading ? 'Sending OTP...' : 'Send OTP'}
                </button>

                <button
                    type="button"
                    style={styles.backButton}
                    onClick={() => {
                      setView('login');
                      setError('');
                      setSuccess('');
                    }}>
                  ← Back to Login
                </button>
              </form>
          )}

          {/* ════════════════════════════════════
                    OTP VERIFICATION VIEW
                ════════════════════════════════════ */}
          {view === 'otp' && (
              <form onSubmit={handleOtpVerify} className="auth-form">
                <div style={styles.otpInfo}>
                  <p style={styles.infoText}>
                    OTP sent to:
                  </p>
                  <p style={styles.otpEmail}>
                    📧 {forgotEmail}
                  </p>
                </div>

                <div className="form-group">
                  <label>Enter OTP</label>
                  <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={resetOtp}
                      onChange={(e) => {
                        const val = e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 6);
                        setResetOtp(val);
                      }}
                      maxLength={6}
                      style={styles.otpInput}
                      required
                  />
                </div>

                <button
                    type="submit"
                    className="auth-button"
                    disabled={loading}>
                  Continue to reset
                </button>

                <button
                    type="button"
                    style={styles.backButton}
                    onClick={() => {
                      setView('forgot');
                      setError('');
                      setSuccess('');
                    }}>
                  ← Back
                </button>
              </form>
          )}

          {/* ════════════════════════════════════
                    RESET PASSWORD VIEW
                ════════════════════════════════════ */}
          {view === 'reset' && (
              <form onSubmit={handleResetPassword} className="auth-form">
                <div className="form-group">
                  <label>New Password</label>
                  <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                  />
                </div>

                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input
                      type="password"
                      placeholder="Re-enter new password"
                      value={confirmNewPassword}
                      onChange={(e) =>
                          setConfirmNewPassword(e.target.value)}
                      required
                  />
                </div>

                <button
                    type="submit"
                    className="auth-button"
                    disabled={loading}>
                  {loading ? 'Resetting...' : 'Reset Password'}
                </button>

                <button
                    type="button"
                    style={styles.backButton}
                    onClick={() => {
                      setView('otp');
                      setError('');
                    }}>
                  ← Back
                </button>
              </form>
          )}

        </div>
      </div>
  );
}

const styles = {
  tabs: {
    display: 'flex',
    gap: '10px',
    marginBottom: '20px',
  },
  activeTab: {
    flex: 1,
    padding: '10px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '14px',
  },
  inactiveTab: {
    flex: 1,
    padding: '10px',
    backgroundColor: '#f5f5f5',
    color: '#757575',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
  },
  forgotContainer: {
    textAlign: 'right',
    marginBottom: '10px',
    marginTop: '-5px',
  },
  forgotLink: {
    background: 'none',
    border: 'none',
    color: '#1a73e8',
    fontSize: '13px',
    cursor: 'pointer',
    textDecoration: 'underline',
    padding: '0',
  },
  doctorNote: {
    backgroundColor: '#fff3e0',
    border: '1px solid #ffcc02',
    borderRadius: '6px',
    padding: '10px 12px',
    fontSize: '13px',
    color: '#e65100',
    marginBottom: '15px',
  },
  infoBox: {
    backgroundColor: '#e3f2fd',
    borderRadius: '8px',
    padding: '15px',
    marginBottom: '20px',
  },
  infoText: {
    margin: '0',
    color: '#424242',
    fontSize: '14px',
    textAlign: 'center',
  },
  otpInfo: {
    backgroundColor: '#e3f2fd',
    borderRadius: '8px',
    padding: '15px',
    marginBottom: '20px',
    textAlign: 'center',
  },
  otpEmail: {
    margin: '8px 0 0',
    color: '#1a73e8',
    fontWeight: '600',
    fontSize: '15px',
  },
  otpInput: {
    textAlign: 'center',
    fontSize: '24px',
    fontWeight: '700',
    letterSpacing: '8px',
  },
  backButton: {
    width: '100%',
    padding: '10px',
    backgroundColor: 'transparent',
    border: '1px solid #e0e0e0',
    borderRadius: '6px',
    cursor: 'pointer',
    color: '#757575',
    fontSize: '14px',
    marginTop: '10px',
  },
};

export default Login;
