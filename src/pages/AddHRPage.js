import React, { useState } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

const AddHRPage = () => {
    const [form, setForm] = useState({ name: '', email: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleAddHR = async () => {
        if (!form.name.trim() || !form.email.trim()) {
            setError('Please fill in all fields.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            await addDoc(collection(db, 'hrs'), {
                name: form.name,
                email: form.email,
            });
            console.log('HR added to Firestore.');
            alert('HR added successfully');
            setForm({ name: '', email: '' });
        } catch (err) {
            console.error('Error adding HR:', err);
            setError('Failed to add HR. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-content">
            <h2>Add HR User</h2>
            <p className="page-subtitle">Register a new HR user who will be able to log in to the system.</p>

            {error && <div className="alert-error">{error}</div>}

            <div className="form-card">
                <div className="form-group">
                    <label>HR Name <span style={{ color: 'red' }}>*</span></label>
                    <input
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="Full name"
                    />
                </div>
                <div className="form-group">
                    <label>HR Email <span style={{ color: 'red' }}>*</span></label>
                    <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="hr@company.com"
                    />
                </div>
                <button
                    className="btn-submit"
                    onClick={handleAddHR}
                    disabled={loading}
                    style={{ marginTop: '1rem' }}
                >
                    {loading ? 'Saving...' : 'Add HR'}
                </button>
            </div>
        </div>
    );
};

export default AddHRPage;
