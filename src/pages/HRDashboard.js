import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import TaskProgressChart from '../components/TaskProgressChart';

/**
 * Build a multi-line time-series dataset for all employees.
 *
 * Strategy: collect all distinct dates (from all tasks), then for each date
 * compute each employee's cumulative completion rate up to that date.
 *
 * Returns:
 *   data  - [{ date: 'Mar 1', 'Alice': 50, 'Bob': 100, ... }, ...]
 *   names - ['Alice', 'Bob', ...]
 */
const buildMultiLineData = (tasksByEmail, empMap) => {
    // Collect all task events sorted chronologically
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

    // Running totals per employee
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

        // Update with the new running rate for this specific employee
        const t = totals[ev.email];
        const a = approved[ev.email];
        pointsByDate[label][ev.email] = t > 0 ? Math.round((a / t) * 100) : 0;
    });

    // Get employee display names
    const names = Object.keys(tasksByEmail).map(email => {
        return empMap[email] || email.split('@')[0];
    });

    // Build flat data array for recharts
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

const HRDashboard = ({ user }) => {
    const [employeeCount, setEmployeeCount] = useState('—');
    const [reviewCount, setReviewCount] = useState('—');
    const [pendingTaskCount, setPendingTaskCount] = useState('—');
    const [streakAlerts, setStreakAlerts] = useState([]);
    const [chartData, setChartData] = useState([]);
    const [chartNames, setChartNames] = useState([]);
    const [empMap, setEmpMap] = useState({});       // email → display name

    // Load employees once
    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const snap = await getDocs(collection(db, 'employees'));
                setEmployeeCount(snap.size);
                const reviewed = snap.docs.filter(d => {
                    const p = d.data().performance;
                    return p && p !== 'Not Evaluated Yet';
                });
                setReviewCount(reviewed.length);

                const map = {};
                snap.docs.forEach(d => {
                    const data = d.data();
                    if (data.email) map[data.email] = data.name?.split(' ')[0] || data.email.split('@')[0];
                });
                setEmpMap(map);
            } catch (err) {
                console.error('Error fetching employees:', err);
            }
        };
        fetchEmployees();
    }, []);

    // Real-time tasks listener
    useEffect(() => {
        const unsubscribe = onSnapshot(collection(db, 'tasks'), (snapshot) => {
            const allTasks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

            // Pending review count
            setPendingTaskCount(allTasks.filter(t => t.completed === true && t.hrDecision === 'Pending').length);

            // Group tasks per employee email
            const tasksByEmail = {};
            allTasks.forEach(t => {
                const email = t.employeeEmail;
                if (email) {
                    if (!tasksByEmail[email]) tasksByEmail[email] = [];
                    tasksByEmail[email].push(t);
                }
            });

            // Build multi-line chart data
            const { data, names } = buildMultiLineData(tasksByEmail, empMap);
            setChartData(data);
            setChartNames(names);

            // Streak alerts — based on last 5 decided tasks per employee
            const decidedTasks = allTasks.filter(t =>
                t.hrDecision === 'Completed' || t.hrDecision === 'Missed Deadline'
            );
            const byEmployee = {};
            decidedTasks.forEach(t => {
                const email = t.employeeEmail;
                if (!byEmployee[email]) byEmployee[email] = { name: t.employeeName, tasks: [] };
                byEmployee[email].tasks.push(t);
            });

            const alerts = [];
            Object.entries(byEmployee).forEach(([, data]) => {
                const sorted = data.tasks.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
                const last5 = sorted.slice(-5);
                if (last5.length >= 5) {
                    if (last5.every(t => t.hrDecision === 'Completed')) {
                        alerts.push({ type: 'promotion', message: `🌟 Employee ${data.name} is capable of promotion. (5 consecutive on-time completions)` });
                    } else if (last5.every(t => t.hrDecision === 'Missed Deadline')) {
                        alerts.push({ type: 'warning', message: `⚠️ Employee ${data.name} is missing deadlines frequently. Immediate action required. (5 consecutive missed deadlines)` });
                    }
                }
            });
            setStreakAlerts(alerts);
        }, (err) => console.error('Tasks listener error:', err));

        return () => unsubscribe();
    }, [empMap]);

    return (
        <div className="page-content">
            <h2>HR Management Dashboard</h2>
            <p className="page-subtitle">Welcome back, {user?.username}. Here's today's overview.</p>

            {/* Streak / Performance Alerts */}
            {streakAlerts.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                    <h3 style={{ marginBottom: '0.75rem' }}>📢 Performance Alerts</h3>
                    {streakAlerts.map((alert, idx) => (
                        <div key={idx} style={{
                            padding: '1rem 1.25rem',
                            marginBottom: '0.75rem',
                            borderRadius: '10px',
                            fontWeight: '600',
                            fontSize: '0.95rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            ...(alert.type === 'promotion'
                                ? { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #86efac' }
                                : { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' })
                        }}>
                            {alert.message}
                        </div>
                    ))}
                </div>
            )}

            {/* Stat Cards */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#ede9fe' }}>🏢</div>
                    <div>
                        <p className="stat-label">Total Employees</p>
                        <p className="stat-value">{employeeCount}</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#fef3c7' }}>📊</div>
                    <div>
                        <p className="stat-label">Performance Reviews Done</p>
                        <p className="stat-value">{reviewCount}</p>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon" style={{ backgroundColor: '#fce7f3' }}>📋</div>
                    <div>
                        <p className="stat-label">Tasks Pending Review</p>
                        <p className="stat-value">{pendingTaskCount}</p>
                    </div>
                </div>
            </div>

            {/* Multi-employee Task Completion Line Graph */}
            <div style={{ marginTop: '2rem' }}>
                <TaskProgressChart
                    data={chartData}
                    names={chartNames}
                    single={false}
                    title="📈 Employee Task Completion Over Time"
                    height={340}
                />
            </div>

            {/* Quick Actions */}
            <div style={{ marginTop: '2rem' }}>
                <h3>Quick Actions</h3>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                    <a href="/hr/add-employee" style={{ textDecoration: 'none' }}>
                        <button className="btn-submit" style={{ margin: 0 }}>➕ Add Employee</button>
                    </a>
                    <a href="/hr/employees" style={{ textDecoration: 'none' }}>
                        <button className="btn-submit" style={{ margin: 0, background: 'linear-gradient(135deg, #a78bfa, #7c3aed)' }}>
                            👥 View Employees
                        </button>
                    </a>
                    <a href="/hr/add-performance" style={{ textDecoration: 'none' }}>
                        <button className="btn-submit" style={{ margin: 0, background: 'linear-gradient(135deg, #6ee7b7, #059669)' }}>
                            📝 Add Performance
                        </button>
                    </a>
                    <a href="/hr/assign-task" style={{ textDecoration: 'none' }}>
                        <button className="btn-submit" style={{ margin: 0, background: 'linear-gradient(135deg, #93c5fd, #2563eb)' }}>
                            📋 Assign Task
                        </button>
                    </a>
                    <a href="/hr/task-review" style={{ textDecoration: 'none' }}>
                        <button className="btn-submit" style={{ margin: 0, background: 'linear-gradient(135deg, #fbbf24, #d97706)' }}>
                            ✅ Task Review
                        </button>
                    </a>
                </div>
            </div>
        </div>
    );
};

export default HRDashboard;
