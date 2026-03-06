import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useNavigate } from 'react-router-dom';

const BADGE_MAP = {
    'Excellent': '⭐ Excellent',
    'Good': '👍 Good',
    'Needs Improvement': '⚠ Needs Improvement',
    'Poor': '❌ Poor',
};

const EmployeeListPage = () => {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const querySnapshot = await getDocs(collection(db, 'employees'));
                setEmployees(querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            } catch (error) {
                console.error('Error fetching employees:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchEmployees();
    }, []);

    const handleDelete = async (empId) => {
        if (!window.confirm('Are you sure you want to remove this employee?')) return;
        try {
            await deleteDoc(doc(db, 'employees', empId));
            setEmployees(prev => prev.filter(e => e.id !== empId));
        } catch (error) {
            console.error('Error deleting employee:', error);
            alert('Failed to delete employee. Please try again.');
        }
    };

    const formatBadge = (perf) => {
        if (!perf) return '—';
        return BADGE_MAP[perf] || perf;
    };

    return (
        <div className="page-content">
            <h2>Employee Directory</h2>
            <p className="page-subtitle">All registered employees, loaded live from Firestore.</p>

            <div className="table-container">
                {loading ? (
                    <p style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>
                        Loading employees from Firebase...
                    </p>
                ) : (
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Job Role</th>
                                <th>Performance</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {employees.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                                        No employees found. Add one using "Add Employee".
                                    </td>
                                </tr>
                            ) : (
                                employees.map(emp => (
                                    <tr key={emp.id}>
                                        <td><strong>{emp.name}</strong></td>
                                        <td>{emp.email}</td>
                                        <td>
                                            <span className="id-badge">
                                                {emp.jobRole || '—'}
                                            </span>
                                        </td>
                                        <td>{formatBadge(emp.performance)}</td>
                                        <td style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button
                                                className="btn-action"
                                                onClick={() => navigate('/hr/add-performance', {
                                                    state: {
                                                        employee: {
                                                            employeeId: emp.id,
                                                            name: emp.name,
                                                            email: emp.email,
                                                        }
                                                    }
                                                })}
                                            >
                                                Add Performance
                                            </button>
                                            <button
                                                className="btn-delete"
                                                onClick={() => handleDelete(emp.id)}
                                            >
                                                Remove
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default EmployeeListPage;
