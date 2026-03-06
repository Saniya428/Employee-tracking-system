import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useLocation, useNavigate } from 'react-router-dom';

const PERFORMANCE_OPTIONS = [
    { value: 'Excellent', label: '⭐ Excellent' },
    { value: 'Good', label: '👍 Good' },
    { value: 'Needs Improvement', label: '⚠ Needs Improvement' },
    { value: 'Poor', label: '❌ Poor' },
];

const AddPerformancePage = () => {
    const location = useLocation();
    const navigate = useNavigate();

    // Employees loaded live from Firestore
    const [employees, setEmployees] = useState([]);
    const [loadingEmps, setLoadingEmps] = useState(true);

    // Pre-fill if navigated from View Employees page
    const preSelected = location.state?.employee || null;

    const [form, setForm] = useState({
        employeeId: preSelected?.employeeId || '',
        employeeName: preSelected?.name || '',
        performance: 'Excellent',
        feedback: '',
        reviewDate: new Date().toISOString().split('T')[0],
    });

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');

    // Load employees from Firestore on mount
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
        if (name === 'employeeId') {
            // Auto-fill employee name from Firestore list
            const emp = employees.find(e => e.id === value);
            setForm({ ...form, employeeId: value, employeeName: emp?.name || '' });
        } else {
            setForm({ ...form, [name]: value });
        }
    };

    // Updates the "performance" field on the employee document in Firestore
    const updateEmployeePerformance = async (employeeId, newPerformance) => {
        const employeeRef = doc(db, 'employees', employeeId);
        await updateDoc(employeeRef, { performance: newPerformance });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.employeeId) {
            setError('Please select an employee.');
            return;
        }
        if (!form.feedback.trim()) {
            setError('Please enter feedback.');
            return;
        }

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            // Persist the selected performance badge to Firestore
            await updateEmployeePerformance(form.employeeId, form.performance);

            console.log('Performance updated in Firestore successfully.');
            alert('Performance updated successfully');

            setSuccess('Performance review saved to Firebase!');
            setForm({
                employeeId: preSelected?.employeeId || '',
                employeeName: preSelected?.name || '',
                performance: 'Excellent',
                feedback: '',
                reviewDate: new Date().toISOString().split('T')[0],
            });
            setTimeout(() => setSuccess(''), 5000);

        } catch (err) {
            console.error('Error updating performance:', err);
            setError('Failed to save. Please check your connection and try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-content">
            <h2>Update Employee Performance</h2>
            <p className="page-subtitle">
                Select an employee, fill in the review details, and click Save. The update is saved permanently in Firebase.
            </p>

            {success && (
                <div className="alert-success">
                    {success}
                    <button className="link-btn" onClick={() => navigate('/hr/employees')}>
                        → View Employees
                    </button>
                </div>
            )}
            {error && <div className="alert-error">{error}</div>}

            <div style={{ maxWidth: '680px', margin: '0 auto' }}>
                <div className="form-card">
                    <form onSubmit={handleSubmit}>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Select Employee</label>
                                {loadingEmps ? (
                                    <select disabled><option>Loading from Firebase...</option></select>
                                ) : (
                                    <select
                                        name="employeeId"
                                        value={form.employeeId}
                                        onChange={handleChange}
                                        required
                                    >
                                        <option value="">-- Select Employee --</option>
                                        {employees.map(emp => (
                                            <option key={emp.id} value={emp.id}>
                                                {emp.name} ({emp.email})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                            <div className="form-group">
                                <label>Employee Name (Auto-filled)</label>
                                <input
                                    name="employeeName"
                                    value={form.employeeName}
                                    readOnly
                                    placeholder="Auto-filled on selection"
                                    style={{ backgroundColor: '#f0f0f0', cursor: 'not-allowed' }}
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Performance Badge</label>
                                <select name="performance" value={form.performance} onChange={handleChange} required>
                                    {PERFORMANCE_OPTIONS.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Review Date</label>
                                <input
                                    type="date"
                                    name="reviewDate"
                                    value={form.reviewDate}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Feedback</label>
                            <textarea
                                name="feedback"
                                value={form.feedback}
                                onChange={handleChange}
                                required
                                rows={4}
                                placeholder="Write detailed feedback about the employee's performance..."
                            />
                        </div>

                        <button type="submit" className="btn-submit" disabled={loading}>
                            {loading ? 'Saving to Firebase...' : 'Save Performance Review'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AddPerformancePage;
