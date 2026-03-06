import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';

const AssignTaskPage = () => {
    const [employees, setEmployees] = useState([]);
    const [loadingEmps, setLoadingEmps] = useState(true);
    const [form, setForm] = useState({
        employeeEmail: '',
        employeeName: '',
        taskTitle: '',
        taskDescription: '',
        deadline: '',
    });
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');

    // Load employees from Firestore
    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const snapshot = await getDocs(collection(db, 'employees'));
                setEmployees(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (err) {
                console.error('Error loading employees:', err);
            } finally {
                setLoadingEmps(false);
            }
        };
        fetchEmployees();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'employeeEmail') {
            const emp = employees.find(e => e.email === value);
            setForm({ ...form, employeeEmail: value, employeeName: emp?.name || '' });
        } else {
            setForm({ ...form, [name]: value });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!form.employeeEmail || !form.taskTitle.trim() || !form.taskDescription.trim() || !form.deadline) {
            setError('Please fill in all fields.');
            return;
        }

        setLoading(true);
        try {
            await addDoc(collection(db, 'tasks'), {
                employeeEmail: form.employeeEmail,
                employeeName: form.employeeName,
                taskTitle: form.taskTitle.trim(),
                taskDescription: form.taskDescription.trim(),
                deadline: form.deadline,
                status: 'Assigned',
                completed: false,
                hrDecision: 'Pending',
                createdAt: Timestamp.now(),
            });

            setSuccess('Task assigned successfully!');
            setForm({ employeeEmail: '', employeeName: '', taskTitle: '', taskDescription: '', deadline: '' });
            setTimeout(() => setSuccess(''), 5000);
        } catch (err) {
            console.error('Error assigning task:', err);
            setError('Failed to assign task. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-content">
            <h2>Assign Task to Employee</h2>
            <p className="page-subtitle">Select an employee and assign a new task with a deadline.</p>

            {success && <div className="alert-success">{success}</div>}
            {error && <div className="alert-error">{error}</div>}

            <div style={{ maxWidth: '660px', margin: '0 auto' }}>
                <div className="form-card">
                    <form onSubmit={handleSubmit}>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Select Employee <span style={{ color: 'red' }}>*</span></label>
                                {loadingEmps ? (
                                    <select disabled><option>Loading employees...</option></select>
                                ) : (
                                    <select name="employeeEmail" value={form.employeeEmail} onChange={handleChange} required>
                                        <option value="">-- Select Employee --</option>
                                        {employees.map(emp => (
                                            <option key={emp.id} value={emp.email}>
                                                {emp.name} ({emp.email})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                            <div className="form-group">
                                <label>Employee Name (Auto-filled)</label>
                                <input
                                    value={form.employeeName}
                                    readOnly
                                    placeholder="Auto-filled on selection"
                                    style={{ backgroundColor: '#f0f0f0', cursor: 'not-allowed' }}
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Task Title <span style={{ color: 'red' }}>*</span></label>
                            <input
                                name="taskTitle"
                                value={form.taskTitle}
                                onChange={handleChange}
                                placeholder="Enter task title"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Task Description <span style={{ color: 'red' }}>*</span></label>
                            <textarea
                                name="taskDescription"
                                value={form.taskDescription}
                                onChange={handleChange}
                                required
                                rows={4}
                                placeholder="Describe the task in detail..."
                            />
                        </div>

                        <div className="form-group">
                            <label>Deadline <span style={{ color: 'red' }}>*</span></label>
                            <input
                                type="date"
                                name="deadline"
                                value={form.deadline}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <button type="submit" className="btn-submit" disabled={loading}>
                            {loading ? 'Assigning Task...' : 'Assign Task'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AssignTaskPage;
