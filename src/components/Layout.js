import React from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

const Layout = ({ children, role }) => {
    return (
        <div className="layout-container">
            <Navbar role={role} />
            <div className="layout-body">
                <Sidebar role={role} />
                <main className="main-content">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default Layout;
