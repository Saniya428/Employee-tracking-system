import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, deleteDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import TaskProgressChart from '../components/TaskProgressChart';

/**
 * Build a multi-line time-series dataset for all employees.
 * Reused logic to keep the stacked line chart consistency with HR/Employee dashboards.
 */
const buildMultiLineData = (tasksByEmail, empMap) => {
    const allEvents = [];
    Object.entries(tasksByEmail).forEach(([email, tasks]) => {
        tasks.forEach(t => {
            const d = t.createdAt?.toDate?.() || new Date(0);
            allEvents.push({ date: d, email, hrDecision: t.hrDecision });
        });
    });
    allEvents.sort((a, b) => a.date - b.date);

    if (!allEvents.length) return { data: [], names: [] };

    // Set origin baseline date (1 day before the very first task)
    const firstDate = allEvents[0].date;
    const originDate = new Date(firstDate.getTime() - 24 * 60 * 60 * 1000);
    const dateLabelOf = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const seenDates = [dateLabelOf(originDate)];

    const totals = {};
    const approved = {};
    Object.keys(tasksByEmail).forEach(email => { totals[email] = 0; approved[email] = 0; });

    // 0% starting point for all employees
    const pointsByDate = {
        [seenDates[0]]: {} // origin is explicitly 0 for everyone
    };
    Object.keys(tasksByEmail).forEach(email => {
        pointsByDate[seenDates[0]][email] = 0;
    });

    // Collect data points progressively
    allEvents.forEach(ev => {
        const label = dateLabelOf(ev.date);
        totals[ev.email]++;
        if (ev.hrDecision === 'Completed') approved[ev.email]++;

        if (!pointsByDate[label]) {
            if (!seenDates.includes(label)) seenDates.push(label);
            pointsByDate[label] = {};
            // Copy previous day's rates into the new day initially
            const prevLabel = seenDates[seenDates.length - 2];
            Object.keys(tasksByEmail).forEach(email => {
                pointsByDate[label][email] = pointsByDate[prevLabel]?.[email] || 0;
            });
        }

        const t = totals[ev.email];
        const a = approved[ev.email];
        pointsByDate[label][ev.email] = t > 0 ? Math.round((a / t) * 100) : 0;
    });

    const names = Object.keys(tasksByEmail).map(email => empMap[email] || email.split('@')[0]);

    const data = seenDates.map(label => {
        const point = { date: label };
        Object.keys(tasksByEmail).forEach(email => {
            const empName = empMap[email] || email.split('@')[0];
            point[empName] = pointsByDate[label]?.[email] ?? 0;
        });
        return point;
    });

    return { data, names };
};

const AdminDashboard = () => {
    const [hrList, setHrList] = useState([]);
    const [employeeCount, setEmployeeCount] = useState(0);
    const [adminCount, setAdminCount] = useState(0);
    const [loadingHRs, setLoadingHRs] = useState(true);

    // Chart and Stats State
    const [chartData, setChartData] = useState([]);
    const [chartNames, setChartNames] = useState([]);
    const [totalTasksCompleted, setTotalTasksCompleted] = useState(0);
    const [consistentEmployeesCount, setConsistentEmployeesCount] = useState(0);

    const [empMap, setEmpMap] = useState({}); // email -> name

    useEffect(() => {
        const fetchData = async () => {
            try {
                const hrSnapshot = await getDocs(collection(db, 'hrs'));
                setHrList(hrSnapshot.docs.map(d => ({ id: d.id, ...d.data() })));

                const empSnapshot = await getDocs(collection(db, 'employees'));
                setEmployeeCount(empSnapshot.size);

                const adminSnapshot = await getDocs(collection(db, 'admins'));
                setAdminCount(adminSnapshot.size);

                const map = {};
                empSnapshot.docs.forEach(d => {
                    const data = d.data();
                    if (data.email) map[data.email] = data.name?.split(' ')[0] || data.email.split('@')[0];
                });
                setEmpMap(map);
            } catch (err) {
                console.error("Error fetching admin data:", err);
            } finally {
                setLoadingHRs(false);
            }
        };

        fetchData();
    }, []);

    // Real-time task listener for admin chart integration
    useEffect(() => {
        const unsubscribe = onSnapshot(collection(db, 'tasks'), (snapshot) => {
            const allTasks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

            let completedOverall = 0;
            const tasksByEmail = {};

            allTasks.forEach(t => {
                const email = t.employeeEmail;
                if (email) {
                    if (!tasksByEmail[email]) tasksByEmail[email] = [];
                    tasksByEmail[email].push(t);
                }
                if (t.hrDecision === 'Completed') {
                    completedOverall++;
                }
            });

            setTotalTasksCompleted(completedOverall);

            // Compute "employees consistently meeting deadlines" 
            // We define "consistent" as >= 81% completion rate (green tier) with at least 1 task
            let consistentCount = 0;
            Object.values(tasksByEmail).forEach(empTasks => {
                const total = empTasks.length;
                const onTime = empTasks.filter(t => t.hrDecision === 'Completed').length;
                if (total > 0 && Math.round((onTime / total) * 100) >= 81) {
                    consistentCount++;
                }
            });
            setConsistentEmployeesCount(consistentCount);

            // Build multi-line chart dataset
            const { data, names } = buildMultiLineData(tasksByEmail, empMap);
            setChartData(data);
            setChartNames(names);

        }, (err) => console.error('Tasks listener error:', err));

        return () => unsubscribe();
    }, [empMap]);

    const handleDeleteHR = async (id) => {
        if (!window.confirm('Are you sure you want to remove this HR?')) {
            return;
        }

        try {
            await deleteDoc(doc(db, 'hrs', id));
            setHrList(prev => prev.filter(hr => hr.id !== id));
        } catch (error) {
            console.error('Error deleting HR:', error);
            alert('Failed to remove HR. Please try again.');
        }
    };

    const handlePromoteToAdmin = async (hr) => {
        // Validation: Verify standard user session token says Admin
        const stored = localStorage.getItem('epms_user');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.role !== 'Admin') {
                alert("Only Admins can assign admin privileges to HR.");
                return;
            }
        } else {
            alert("Only Admins can assign admin privileges to HR.");
            return;
        }

        if (adminCount >= 3) {
            alert("Maximum of 3 Admins allowed. Cannot promote more HRs.");
            return;
        }

        if (!window.confirm(`Are you sure you want to promote ${hr.name} to Admin?`)) {
            return;
        }

        try {
            // 1. Double check actual count to avoid race conditions
            const adminSnapshot = await getDocs(collection(db, 'admins'));
            if (adminSnapshot.size >= 3) {
                alert("Maximum of 3 Admins allowed. Cannot promote more HRs.");
                setAdminCount(adminSnapshot.size); // Sync UI
                return;
            }

            // 2. Add to admins collection
            const adminData = { ...hr, role: 'Admin' };
            await setDoc(doc(db, 'admins', hr.id), adminData);

            // 3. Delete from hrs collection
            await deleteDoc(doc(db, 'hrs', hr.id));

            // 4. Update UI
            setHrList(prev => prev.filter(h => h.id !== hr.id));
            setAdminCount(prev => prev + 1);
            alert(`${hr.name} has been successfully promoted to Admin.`);
        } catch (error) {
            console.error('Error promoting HR:', error);
            alert('Failed to promote HR. Please try again.');
        }
    };

    return (
        <div className="page-content">
            <h2>Admin Overview</h2>
            <p className="page-subtitle">System-wide statistics and centralized HR management.</p>

            {/* Stat Cards */}
            <div className="stats-grid" style={{ marginBottom: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#fee2e2' }}>👑</div>
                    <div>
                        <p className="stat-label">Total Admins</p>
                        <p className="stat-value">{adminCount} / 3</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#ede9fe' }}>👥</div>
                    <div>
                        <p className="stat-label">Total HR</p>
                        <p className="stat-value">{hrList.length}</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#d1fae5' }}>🏢</div>
                    <div>
                        <p className="stat-label">Total Employees</p>
                        <p className="stat-value">{employeeCount}</p>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                <div className="stat-card" style={{ border: '1px solid rgba(34, 197, 94, 0.2)', background: 'linear-gradient(145deg, rgba(34, 197, 94, 0.05), rgba(20, 24, 39, 0.8))' }}>
                    <div className="stat-icon" style={{ backgroundColor: '#dcfce7', color: '#166534' }}>✅</div>
                    <div>
                        <p className="stat-label">Total Completed Tasks</p>
                        <p className="stat-value">{totalTasksCompleted}</p>
                    </div>
                </div>
                <div className="stat-card" style={{ border: '1px solid rgba(99, 102, 241, 0.2)', background: 'linear-gradient(145deg, rgba(99, 102, 241, 0.05), rgba(20, 24, 39, 0.8))' }}>
                    <div className="stat-icon" style={{ backgroundColor: '#e0e7ff', color: '#3730a3' }}>🌟</div>
                    <div>
                        <p className="stat-label">Consistent Performers</p>
                        <p className="stat-value">{consistentEmployeesCount}</p>
                    </div>
                </div>
            </div>

            {/* Admin Overview Single Full-Width Chart */}
            <div style={{ marginBottom: '2.5rem' }}>
                <TaskProgressChart
                    data={chartData}
                    names={chartNames}
                    single={false}
                    title="📈 Global Employee Task Completion Over Time"
                    height={380}
                />
            </div>

            {/* HR Management Table */}
            <div>
                <h3>HR Management</h3>
                <div className="table-container" style={{ marginTop: '1rem' }}>
                    {loadingHRs ? (
                        <p style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>
                            Loading HR data from Firebase...
                        </p>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>HR Name</th>
                                    <th>HR Email</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {hrList.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                                            No HR users registered. Add one below.
                                        </td>
                                    </tr>
                                ) : (
                                    hrList.map((hr, index) => (
                                        <tr key={hr.id}>
                                            <td>{index + 1}</td>
                                            <td><strong>{hr.name}</strong></td>
                                            <td>{hr.email}</td>
                                            <td style={{ display: 'flex', gap: '8px' }}>
                                                <button
                                                    className="btn-primary"
                                                    onClick={() => handlePromoteToAdmin(hr)}
                                                    disabled={adminCount >= 3}
                                                    style={{
                                                        padding: '0.4rem 0.8rem',
                                                        fontSize: '0.85rem',
                                                        opacity: adminCount >= 3 ? 0.5 : 1,
                                                        cursor: adminCount >= 3 ? 'not-allowed' : 'pointer'
                                                    }}
                                                    title={adminCount >= 3 ? "Max admins reached" : "Promote to Admin"}
                                                >
                                                    Promote to Admin
                                                </button>
                                                <button
                                                    className="btn-delete"
                                                    onClick={() => handleDeleteHR(hr.id)}
                                                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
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
        </div>
    );
};

export default AdminDashboard;
