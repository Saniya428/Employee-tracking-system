import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const FILTER_OPTIONS = ['All Tasks', 'Not Completed', 'Awaiting Review', 'Approved', 'Rejected'];

const STATUS_STYLES = {
    'Assigned': { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' },
    'Completed - Waiting HR Review': { backgroundColor: '#fef9c3', color: '#854d0e', border: '1px solid #fef08a' },
    'Approved': { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' },
    'Rejected': { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
};

const isIncomplete = (task) => task.status === 'Assigned' || !task.completed;

const TaskReviewPage = () => {
    const [allTasks, setAllTasks] = useState([]);
    const [filter, setFilter] = useState('All Tasks');
    const [loading, setLoading] = useState(true);

    // Real-time listener for ALL tasks
    useEffect(() => {
        const unsubscribe = onSnapshot(collection(db, 'tasks'), (snapshot) => {
            const tasks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            // Sort: incomplete first, then by deadline
            tasks.sort((a, b) => {
                if (isIncomplete(a) && !isIncomplete(b)) return -1;
                if (!isIncomplete(a) && isIncomplete(b)) return 1;
                return (a.deadline || '').localeCompare(b.deadline || '');
            });
            setAllTasks(tasks);
            setLoading(false);
        }, (err) => {
            console.error('Tasks listener error:', err);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const handleDecision = async (taskId, decision) => {
        const newStatus = decision === 'approve' ? 'Approved' : 'Rejected';
        const newHrDecision = decision === 'approve' ? 'Completed' : 'Needs Improvement';
        try {
            await updateDoc(doc(db, 'tasks', taskId), {
                status: newStatus,
                hrDecision: newHrDecision,
            });
            // onSnapshot updates the list automatically
        } catch (err) {
            console.error('Error updating task decision:', err);
            alert('Failed to update task. Please try again.');
        }
    };

    // Apply filter
    const filtered = allTasks.filter(task => {
        if (filter === 'Not Completed') return isIncomplete(task);
        if (filter === 'Awaiting Review') return task.completed && task.hrDecision === 'Pending';
        if (filter === 'Approved') return task.hrDecision === 'Completed';
        if (filter === 'Rejected') return task.hrDecision === 'Needs Improvement' || task.hrDecision === 'Missed Deadline';
        return true; // All Tasks
    });

    // Summary counts
    const totalCount = allTasks.length;
    const incompleteCount = allTasks.filter(isIncomplete).length;
    const awaitingCount = allTasks.filter(t => t.completed && t.hrDecision === 'Pending').length;
    const approvedCount = allTasks.filter(t => t.hrDecision === 'Completed').length;

    return (
        <div className="page-content">
            <h2>Task Review</h2>
            <p className="page-subtitle">Monitor all employee tasks, review completions, and approve or reject submissions.</p>

            {/* Summary Stat Pills */}
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem', marginTop: '1rem' }}>
                {[
                    { label: 'Total Tasks', value: totalCount, bg: '#ede9fe', color: '#6d28d9' },
                    { label: 'Not Completed', value: incompleteCount, bg: '#fee2e2', color: '#991b1b' },
                    { label: 'Awaiting Review', value: awaitingCount, bg: '#fef9c3', color: '#854d0e' },
                    { label: 'Approved', value: approvedCount, bg: '#dcfce7', color: '#166534' },
                ].map(s => (
                    <div key={s.label} style={{
                        background: s.bg,
                        color: s.color,
                        border: `1px solid ${s.color}33`,
                        borderRadius: '10px',
                        padding: '0.5rem 1rem',
                        fontWeight: '700',
                        fontSize: '0.85rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                    }}>
                        <span style={{ fontSize: '1.1rem', fontWeight: '800' }}>{s.value}</span>
                        {s.label}
                    </div>
                ))}
            </div>

            {/* Filter Tabs */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                {FILTER_OPTIONS.map(opt => (
                    <button
                        key={opt}
                        onClick={() => setFilter(opt)}
                        style={{
                            padding: '0.4rem 1rem',
                            borderRadius: '20px',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: '600',
                            fontSize: '0.82rem',
                            transition: 'all 0.15s',
                            background: filter === opt
                                ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                                : 'rgba(255,255,255,0.06)',
                            color: filter === opt ? '#fff' : '#94a3b8',
                            boxShadow: filter === opt ? '0 2px 8px rgba(99,102,241,0.35)' : 'none',
                        }}
                    >
                        {opt}
                    </button>
                ))}
            </div>

            {/* Tasks Table */}
            <div className="table-container">
                {loading ? (
                    <p style={{ padding: '2rem', textAlign: 'center', color: '#888' }}>Loading tasks...</p>
                ) : (
                    <table>
                        <thead>
                            <tr>
                                <th>Employee</th>
                                <th>Task Title</th>
                                <th>Deadline</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                                        No tasks match this filter.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map(task => {
                                    const incomplete = isIncomplete(task);
                                    const overdue = task.deadline && new Date().toISOString().split('T')[0] > task.deadline && incomplete;
                                    return (
                                        <tr
                                            key={task.id}
                                            style={{
                                                // Highlight incomplete rows with a subtle red-tinted left border
                                                borderLeft: incomplete
                                                    ? '3px solid #ef4444'
                                                    : '3px solid transparent',
                                                background: incomplete
                                                    ? 'rgba(239,68,68,0.04)'
                                                    : 'transparent',
                                            }}
                                        >
                                            <td>
                                                <strong>{task.employeeName}</strong>
                                                <br />
                                                <span style={{ fontSize: '0.78rem', color: '#888' }}>{task.employeeEmail}</span>
                                            </td>
                                            <td>
                                                <strong>{task.taskTitle}</strong>
                                                {incomplete && (
                                                    <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', background: '#fee2e2', color: '#991b1b', padding: '0.15rem 0.4rem', borderRadius: '6px', fontWeight: '600' }}>
                                                        PENDING
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {task.deadline}
                                                {overdue && (
                                                    <span style={{ marginLeft: '0.4rem', color: '#dc2626', fontWeight: '700', fontSize: '0.75rem' }}>
                                                        ⚠ Overdue
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span style={{
                                                    padding: '0.3rem 0.75rem',
                                                    borderRadius: '20px',
                                                    fontWeight: '600',
                                                    fontSize: '0.78rem',
                                                    ...(STATUS_STYLES[task.status] || {}),
                                                }}>
                                                    {task.hrDecision === 'Missed Deadline'
                                                        ? '❌ Missed Deadline'
                                                        : task.status}
                                                </span>
                                            </td>
                                            <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                                {task.completed && task.hrDecision === 'Pending' ? (
                                                    <>
                                                        <button
                                                            style={{ backgroundColor: '#16a34a', color: '#fff', border: 'none', padding: '0.35rem 0.7rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem' }}
                                                            onClick={() => handleDecision(task.id, 'approve')}
                                                        >
                                                            ✅ Approve
                                                        </button>
                                                        <button
                                                            className="btn-delete"
                                                            style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                                                            onClick={() => handleDecision(task.id, 'reject')}
                                                        >
                                                            ❌ Reject
                                                        </button>
                                                    </>
                                                ) : (
                                                    <span style={{ color: '#555', fontSize: '0.82rem' }}>
                                                        {task.hrDecision === 'Completed' ? '✅ Approved'
                                                            : task.hrDecision === 'Needs Improvement' ? '❌ Rejected'
                                                                : task.hrDecision === 'Missed Deadline' ? '❌ Missed'
                                                                    : '⏳ Waiting'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default TaskReviewPage;
