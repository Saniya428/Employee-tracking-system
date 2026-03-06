import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import TaskProgressChart from '../components/TaskProgressChart';

const BADGE_MAP = {
    'Excellent': '⭐ Excellent',
    'Good': '👍 Good',
    'Needs Improvement': '⚠ Needs Improvement',
    'Poor': '❌ Poor',
};

const STATUS_STYLES = {
    'Assigned': { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' },
    'Completed - Waiting HR Review': { backgroundColor: '#fef9c3', color: '#854d0e', border: '1px solid #fef08a' },
    'Approved': { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' },
    'Rejected': { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
    'Missed Deadline': { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
};

/**
 * Build time-series line data for one employee.
 * Each point = cumulative completion rate after each task event (sorted by createdAt).
 * Returns [{ date: 'Mar 1', rate: 50 }, ...]
 */
const buildSingleLineData = (tasks) => {
    if (!tasks.length) return [];

    // Sort by createdAt ascending
    const sorted = [...tasks].sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));

    // Baseline point starting at 0% right before the first task completion/event
    const firstDate = sorted[0].createdAt?.toDate?.() || new Date();
    // Start slightly before the first event to show the slope from 0
    const originDate = new Date(firstDate.getTime() - 24 * 60 * 60 * 1000);

    const data = [{
        date: originDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        rate: 0
    }];

    let approved = 0;
    sorted.forEach((task, i) => {
        if (task.hrDecision === 'Completed') approved++;
        const total = i + 1;
        const rate = Math.round((approved / total) * 100);
        const d = task.createdAt?.toDate?.() || new Date();
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        // Only add a new point if the label is different, or overwrite to get the latest state for that day
        const existing = data.find(p => p.date === label);
        if (existing) {
            existing.rate = rate; // keep the latest running rate for the day
        } else {
            data.push({ date: label, rate });
        }
    });

    // Ensure the graph has at least two visual points even for 1 task
    if (data.length === 1 && sorted.length > 0) {
        data.push({ date: 'Today', rate: data[0].rate });
    }

    return data;
};

const EmployeeDashboard = () => {
    const [employeeData, setEmployeeData] = useState(null);
    const [performanceData, setPerformanceData] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tasksLoading, setTasksLoading] = useState(true);

    const loggedIn = (() => {
        try {
            const stored = localStorage.getItem('epms_user');
            return stored ? JSON.parse(stored) : null;
        } catch (_) { return null; }
    })();

    useEffect(() => {
        const loggedInEmail = localStorage.getItem('userEmail') || loggedIn?.email;
        if (!loggedIn || !loggedInEmail) return;

        const fetchEmployee = async () => {
            try {
                const q = query(collection(db, 'employees'), where('email', '==', loggedInEmail));
                const snapshot = await getDocs(q);
                if (!snapshot.empty) {
                    const empDoc = snapshot.docs[0].data();
                    setEmployeeData(empDoc);
                    setPerformanceData(empDoc.performance || 'Not Evaluated Yet');
                } else {
                    setPerformanceData('No Record Found');
                }
            } catch (err) {
                console.error('Error fetching employee:', err);
                setPerformanceData('Error loading data');
            } finally {
                setLoading(false);
            }
        };

        // Real-time task listener
        const q = query(collection(db, 'tasks'), where('employeeEmail', '==', loggedInEmail));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setTasks(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            setTasksLoading(false);
        }, (err) => {
            console.error('Error listening to tasks:', err);
            setTasksLoading(false);
        });

        fetchEmployee();
        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Time-series chart data for just this employee
    const chartData = buildSingleLineData(tasks);

    const isOverdue = (deadline) => {
        if (!deadline) return false;
        return new Date().toISOString().split('T')[0] > deadline;
    };

    const handleMarkCompleted = async (task) => {
        try {
            if (isOverdue(task.deadline)) {
                await updateDoc(doc(db, 'tasks', task.id), {
                    completed: true,
                    status: 'Rejected',
                    hrDecision: 'Missed Deadline',
                });
            } else {
                await updateDoc(doc(db, 'tasks', task.id), {
                    completed: true,
                    status: 'Completed - Waiting HR Review',
                });
            }
        } catch (err) {
            console.error('Error marking task as completed:', err);
            alert('Failed to update task. Please try again.');
        }
    };

    const handleRedoTask = async (taskId) => {
        try {
            await updateDoc(doc(db, 'tasks', taskId), {
                completed: false,
                status: 'Assigned',
                hrDecision: 'Pending',
            });
        } catch (err) {
            console.error('Error resetting task:', err);
            alert('Failed to reset task. Please try again.');
        }
    };

    const getBadgeStyle = (perf) => {
        if (!perf) return { backgroundColor: '#f3f4f6', color: '#374151' };
        const text = perf.toLowerCase();
        if (text.includes('excellent')) return { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
        if (text.includes('good')) return { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' };
        if (text.includes('needs improvement')) return { backgroundColor: '#fef9c3', color: '#854d0e', border: '1px solid #fef08a' };
        if (text.includes('poor')) return { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' };
        return { backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' };
    };

    const formatBadge = (perf) => {
        if (!perf) return '—';
        return BADGE_MAP[perf] || perf;
    };

    const isRejected = (task) =>
        task.status === 'Rejected' ||
        task.hrDecision === 'Needs Improvement' ||
        task.hrDecision === 'Missed Deadline';

    return (
        <div className="page-content">
            <h2>Welcome, {loggedIn?.username || 'Employee'} 👋</h2>
            <p className="page-subtitle">Your personal information, task progress, and performance summary.</p>

            {/* Employee Info Card */}
            <div className="info-card" style={{ marginTop: '1.5rem' }}>
                <h3>Employee Information</h3>
                <div className="info-grid">
                    <div>
                        <span className="info-label">Name</span>
                        <span className="info-value">{employeeData?.name || loggedIn?.username || '—'}</span>
                    </div>
                    <div>
                        <span className="info-label">Email</span>
                        <span className="info-value">{employeeData?.email || loggedIn?.email || '—'}</span>
                    </div>
                    <div>
                        <span className="info-label">Job Role</span>
                        <span className="info-value">{employeeData?.jobRole || '—'}</span>
                    </div>
                </div>
            </div>

            {/* Performance */}
            <div style={{ marginTop: '2rem' }}>
                <h3>My Performance Record</h3>
                <div className="form-card" style={{ marginTop: '1rem', padding: '2rem' }}>
                    {loading ? (
                        <p style={{ color: '#888', textAlign: 'center' }}>Loading performance status...</p>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ fontWeight: '600', fontSize: '1.1rem', color: '#334155' }}>Performance:</span>
                            <span style={{ padding: '0.4rem 1rem', borderRadius: '20px', fontWeight: '600', fontSize: '0.95rem', ...getBadgeStyle(performanceData) }}>
                                {formatBadge(performanceData)}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Task Completion Line Graph */}
            <div style={{ marginTop: '2rem' }}>
                <TaskProgressChart
                    data={chartData}
                    single={true}
                    title="📈 My Task Completion Progress Over Time"
                    height={240}
                />
            </div>

            {/* Assigned Tasks */}
            <div style={{ marginTop: '2rem' }}>
                <h3>My Tasks</h3>
                <div className="table-container" style={{ marginTop: '1rem' }}>
                    {tasksLoading ? (
                        <p style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>Loading tasks...</p>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>Title</th>
                                    <th>Description</th>
                                    <th>Deadline</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tasks.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                                            No tasks assigned yet.
                                        </td>
                                    </tr>
                                ) : (
                                    tasks.map(task => (
                                        <tr key={task.id}>
                                            <td><strong>{task.taskTitle}</strong></td>
                                            <td style={{ maxWidth: '220px', whiteSpace: 'pre-wrap' }}>{task.taskDescription}</td>
                                            <td>
                                                {task.deadline}
                                                {task.status === 'Assigned' && isOverdue(task.deadline) && (
                                                    <span style={{ marginLeft: '0.4rem', color: '#dc2626', fontWeight: '600', fontSize: '0.75rem' }}>
                                                        ⚠ Overdue
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span style={{
                                                    padding: '0.3rem 0.75rem',
                                                    borderRadius: '20px',
                                                    fontWeight: '600',
                                                    fontSize: '0.8rem',
                                                    ...(STATUS_STYLES[task.status] || {}),
                                                }}>
                                                    {task.hrDecision === 'Missed Deadline' ? '❌ Missed Deadline' : task.status}
                                                </span>
                                            </td>
                                            <td style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                {task.status === 'Assigned' && (
                                                    <button
                                                        className="btn-submit"
                                                        style={{ margin: 0, padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                                                        onClick={() => handleMarkCompleted(task)}
                                                    >
                                                        ✅ Mark as Completed
                                                    </button>
                                                )}
                                                {isRejected(task) && (
                                                    <button
                                                        className="btn-submit"
                                                        style={{ margin: 0, padding: '0.4rem 0.8rem', fontSize: '0.85rem', background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}
                                                        onClick={() => handleRedoTask(task.id)}
                                                    >
                                                        🔄 Redo Task
                                                    </button>
                                                )}
                                                {!isRejected(task) && task.status !== 'Assigned' && (
                                                    <span style={{ color: '#888', fontSize: '0.85rem' }}>—</span>
                                                )}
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

export default EmployeeDashboard;
