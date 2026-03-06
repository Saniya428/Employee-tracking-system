import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider } from './context/DataContext';
import LoginPage from './pages/LoginPage';
import EmployeeDashboard from './pages/EmployeeDashboard';
import HRDashboard from './pages/HRDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AddEmployeePage from './pages/AddEmployeePage';
import EmployeeListPage from './pages/EmployeeListPage';
import AddPerformancePage from './pages/AddPerformancePage';
import AssignTaskPage from './pages/AssignTaskPage';
import TaskReviewPage from './pages/TaskReviewPage';
import AddHRPage from './pages/AddHRPage';
import Layout from './components/Layout';
import './styles/globals.css';

function App() {
  // Initialize user from localStorage so session survives a page refresh
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('epms_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.isAuthenticated) return parsed;
      }
    } catch (_) { }
    return null;
  });

  // PrivateRoute wrapper — reads from localStorage as the source of truth
  const PrivateRoute = ({ children, allowedRoles }) => {
    let parsed = null;
    try {
      const stored = localStorage.getItem('epms_user');
      if (!stored) return <Navigate to="/" />;
      parsed = JSON.parse(stored);
      if (!parsed.isAuthenticated) return <Navigate to="/" />;

      if (allowedRoles && !allowedRoles.includes(parsed.role)) {
        // Redirect logic based on role
        alert("You do not have admin privileges.");
        if (parsed.role === 'Employee') return <Navigate to="/dashboard" />;
        if (parsed.role === 'HR') return <Navigate to="/hr" />;
        return <Navigate to="/" />;
      }
    } catch (_) {
      return <Navigate to="/" />;
    }
    return <Layout role={parsed?.role}>{children}</Layout>;
  };

  return (
    <DataProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LoginPage setUser={setUser} />} />

          {/* Employee */}
          <Route path="/dashboard" element={
            <PrivateRoute allowedRoles={['Employee']}>
              <EmployeeDashboard user={user} />
            </PrivateRoute>
          } />

          {/* HR */}
          <Route path="/hr" element={
            <PrivateRoute allowedRoles={['HR']}>
              <HRDashboard user={user} />
            </PrivateRoute>
          } />
          <Route path="/hr/employees" element={
            <PrivateRoute allowedRoles={['HR']}>
              <EmployeeListPage />
            </PrivateRoute>
          } />
          <Route path="/hr/add-employee" element={
            <PrivateRoute allowedRoles={['HR']}>
              <AddEmployeePage />
            </PrivateRoute>
          } />
          <Route path="/hr/add-performance" element={
            <PrivateRoute allowedRoles={['HR']}>
              <AddPerformancePage />
            </PrivateRoute>
          } />
          <Route path="/hr/assign-task" element={
            <PrivateRoute allowedRoles={['HR']}>
              <AssignTaskPage />
            </PrivateRoute>
          } />
          <Route path="/hr/task-review" element={
            <PrivateRoute allowedRoles={['HR']}>
              <TaskReviewPage />
            </PrivateRoute>
          } />

          {/* Admin */}
          <Route path="/admin" element={
            <PrivateRoute allowedRoles={['Admin']}>
              <AdminDashboard user={user} />
            </PrivateRoute>
          } />
          <Route path="/admin/add-hr" element={
            <PrivateRoute allowedRoles={['Admin']}>
              <AddHRPage />
            </PrivateRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Router>
    </DataProvider>
  );
}

export default App;
