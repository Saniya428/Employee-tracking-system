import React from 'react';

const Navbar = ({ role }) => {
    const handleLogout = () => {
        localStorage.removeItem('epms_user');
        window.location.href = '/';
    };

    return (
        <nav className="navbar">
            <div className="navbar-brand">
                Employee Performance Tracker
            </div>
            <div className="navbar-user">
                <span className="user-role">Role: {role}</span>
                <button className="logout-btn" onClick={handleLogout}>Logout</button>
            </div>
        </nav>
    );
};

export default Navbar;
