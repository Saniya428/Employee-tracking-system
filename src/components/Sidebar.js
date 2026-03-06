import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

const Sidebar = ({ role }) => {
    const navigate = useNavigate();

    const handleLogout = () => {
        localStorage.removeItem('epms_user');
        navigate('/');
    };

    return (
        <aside className="sidebar">
            <ul className="sidebar-links">
                {/* Employee links */}
                {role === 'Employee' && (
                    <li><Link to="/dashboard">📊 Dashboard</Link></li>
                )}

                {/* HR links */}
                {role === 'HR' && (
                    <>
                        <li><Link to="/hr">📊 Dashboard</Link></li>
                        <li><Link to="/hr/employees">👥 View Employees</Link></li>
                        <li><Link to="/hr/add-employee">➕ Add Employee</Link></li>
                        <li><Link to="/hr/add-performance">📝 Add Performance</Link></li>
                        <li><Link to="/hr/assign-task">📋 Assign Task</Link></li>
                        <li><Link to="/hr/task-review">✅ Task Review</Link></li>
                    </>
                )}

                {/* Admin links */}
                {role === 'Admin' && (
                    <>
                        <li><Link to="/admin">🛡️ Admin Dashboard</Link></li>
                        <li><Link to="/admin/add-hr">➕ Add HR</Link></li>
                    </>
                )}

                <li style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '1rem' }}>
                    <button
                        onClick={handleLogout}
                        style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.1rem', textAlign: 'left', width: '100%' }}
                    >
                        🚪 Logout
                    </button>
                </li>
            </ul>
        </aside>
    );
};

export default Sidebar;
