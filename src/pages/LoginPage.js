import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

const LoginPage = ({ setUser }) => {
    const [formData, setFormData] = useState({ username: '', email: '', role: 'Employee' });
    const [loading, setLoading] = useState(false);
    const [warning, setWarning] = useState('');
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setWarning('');
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setWarning('');
        setLoading(true);

        try {
            const { username, email, role } = formData;

            // ── Admin: bypass Firestore check ──────────────────────────────
            if (role === 'Admin') {
                commitLogin({ username, email, role });
                return;
            }

            // ── HR: must match BOTH name and email in "hrs" collection ─────
            if (role === 'HR') {
                const q = query(
                    collection(db, 'hrs'),
                    where('name', '==', username),
                    where('email', '==', email)
                );
                const snap = await getDocs(q);
                if (snap.empty) {
                    setWarning('You are not registered in the company system. Please contact HR or Admin.');
                    return;
                }
                commitLogin({ username, email, role });
                return;
            }

            // ── Employee: must match BOTH name and email in "employees" collection ──
            if (role === 'Employee') {
                const q = query(
                    collection(db, 'employees'),
                    where('name', '==', username),
                    where('email', '==', email)
                );
                const snap = await getDocs(q);
                if (snap.empty) {
                    setWarning('You are not registered in the company system. Please contact HR or Admin.');
                    return;
                }
                commitLogin({ username, email, role });
                return;
            }

        } catch (err) {
            console.error('Login error:', err);
            setWarning('Unable to verify credentials. Please check your connection.');
        } finally {
            setLoading(false);
        }
    };

    const commitLogin = ({ username, email, role }) => {
        const userData = { username, email, role, isAuthenticated: true };
        localStorage.setItem('epms_user', JSON.stringify(userData));
        localStorage.setItem('userEmail', email);
        setUser(userData);
        if (role === 'Employee') navigate('/dashboard');
        else if (role === 'HR') navigate('/hr');
        else if (role === 'Admin') navigate('/admin');
    };

    return (
        <div className="login-container">
            <div className="glass-card">
                <div className="login-header">
                    <h1>Employee Performance Tracker</h1>
                    <p>Smart employee evaluation system</p>
                </div>

                {warning && (
                    <div style={{
                        background: 'rgba(254,226,226,0.9)',
                        color: '#991b1b',
                        border: '1px solid #fca5a5',
                        borderRadius: '10px',
                        padding: '0.75rem 1rem',
                        marginBottom: '1rem',
                        fontSize: '0.9rem',
                        fontWeight: '500',
                    }}>
                        ⚠️ {warning}
                    </div>
                )}

                <form onSubmit={handleLogin}>
                    <div className="form-group">
                        <label>Username</label>
                        <input
                            type="text"
                            name="username"
                            value={formData.username}
                            onChange={handleChange}
                            required
                            placeholder="Enter username"
                        />
                    </div>
                    <div className="form-group">
                        <label>Email</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            placeholder="user@example.com"
                        />
                    </div>
                    <div className="form-group">
                        <label>Role</label>
                        <select name="role" value={formData.role} onChange={handleChange}>
                            <option value="Employee">Employee</option>
                            <option value="HR">HR</option>
                            <option value="Admin">Admin</option>
                        </select>
                    </div>
                    <button type="submit" className="btn-futuristic" disabled={loading}>
                        {loading ? 'Verifying...' : 'Login'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default LoginPage;
