import React, { useState } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useData } from '../context/DataContext';

const JOB_ROLES = [
    'Software Developer',
    'Team Lead',
    'Project Manager',
    'Sales Executive',
    'Sales Manager',
    'Marketing Executive',
    'Marketing Manager',
    'Customer Support Executive',
    'Operations Manager',
    'Business Analyst',
    'Product Manager',
    'Quality Assurance Engineer',
];

const EMPTY_FORM = { name: '', email: '', jobRole: 'Software Developer' };

const AddEmployeePage = () => {
    const { addEmployee } = useData();
    const [form, setForm] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleAddEmployee = async () => {
        // Basic validation
        if (!form.name.trim() || !form.email.trim()) {
            setError('Please fill in all required fields.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            // Save to Firestore "employees" collection
            await addDoc(collection(db, 'employees'), {
                name: form.name,
                email: form.email,
                jobRole: form.jobRole,
                performance: 'Not Evaluated Yet',
            });

            console.log('Employee added successfully to Firestore.');

            // Update local UI state
            addEmployee({
                employeeId: `EMP${Date.now()}`,
                name: form.name,
                email: form.email,
                department: form.jobRole,
                position: form.jobRole,
            });

            alert('Employee added successfully');
            setForm(EMPTY_FORM);

        } catch (err) {
            console.error('Error adding employee:', err);
            setError('Failed to save employee. Please check your connection and try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-content">
            <h2>Add New Employee</h2>
            <p className="page-subtitle">Fill in the details below to register a new employee.</p>

            {error && <div className="alert-error">{error}</div>}

            <div style={{ maxWidth: '540px', margin: '0 auto' }}>
                <div className="form-card">
                    <div className="form-group">
                        <label>Employee Name <span style={{ color: 'red' }}>*</span></label>
                        <input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="Full name"
                        />
                    </div>

                    <div className="form-group">
                        <label>Employee Email <span style={{ color: 'red' }}>*</span></label>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="employee@company.com"
                        />
                    </div>

                    <div className="form-group">
                        <label>Job Role (Designation) <span style={{ color: 'red' }}>*</span></label>
                        <select name="jobRole" value={form.jobRole} onChange={handleChange}>
                            {JOB_ROLES.map(role => (
                                <option key={role} value={role}>{role}</option>
                            ))}
                        </select>
                    </div>

                    <button
                        className="btn-submit"
                        onClick={handleAddEmployee}
                        disabled={loading}
                        style={{ marginTop: '1.5rem' }}
                    >
                        {loading ? 'Saving to Firebase...' : 'Add Employee'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddEmployeePage;
