import React, { createContext, useContext, useState } from 'react';

// ─── Seed Data ─────────────────────────────────────────────────────────────────

const initialEmployees = [
    { employeeId: 'EMP001', name: 'Sarah Jenkins', email: 'sarah@company.com', department: 'Engineering', position: 'Senior Developer' },
    { employeeId: 'EMP002', name: 'Michael Chen', email: 'michael@company.com', department: 'Design', position: 'Product Designer' },
    { employeeId: 'EMP003', name: 'Emma Davis', email: 'emma@company.com', department: 'Marketing', position: 'Marketing Manager' },
    { employeeId: 'EMP004', name: 'James Wilson', email: 'james@company.com', department: 'Engineering', position: 'QA Tester' },
    { employeeId: 'EMP005', name: 'Olivia Martinez', email: 'olivia@company.com', department: 'Human Resources', position: 'HR Specialist' },
];

const initialPerformance = [
    { employeeId: 'EMP001', employeeName: 'Sarah Jenkins', rating: 5, feedback: 'Excellent teamwork and project delivery.', reviewDate: '2025-01-15' },
    { employeeId: 'EMP001', employeeName: 'Sarah Jenkins', rating: 4, feedback: 'Strong technical skills shown in Module B.', reviewDate: '2024-12-01' },
    { employeeId: 'EMP002', employeeName: 'Michael Chen', rating: 4, feedback: 'Creative designs that delighted stakeholders.', reviewDate: '2025-01-20' },
    { employeeId: 'EMP003', employeeName: 'Emma Davis', rating: 3, feedback: 'Good progress, focus on communication.', reviewDate: '2024-10-20' },
    { employeeId: 'EMP004', employeeName: 'James Wilson', rating: 5, feedback: 'Thorough testing with zero escapes this cycle.', reviewDate: '2025-02-05' },
    { employeeId: 'EMP005', name: 'Olivia Martinez', rating: 4, feedback: 'Excellent culture-building initiatives.', reviewDate: '2025-01-30' },
];

const initialHRUsers = [
    { name: 'Diana Prince', email: 'diana@company.com', department: 'Human Resources' },
    { name: 'Bruce Wayne', email: 'bruce@company.com', department: 'Engineering' },
];

// ─── Context ────────────────────────────────────────────────────────────────────

const DataContext = createContext(null);

export const DataProvider = ({ children }) => {
    const [employees, setEmployees] = useState(initialEmployees);
    const [performance, setPerformance] = useState(initialPerformance);
    const [hrUsers] = useState(initialHRUsers);

    const addEmployee = (employee) => {
        setEmployees(prev => [...prev, employee]);
    };

    const addPerformance = (review) => {
        setPerformance(prev => [...prev, review]);
    };

    const getEmployeePerformance = (employeeId) => {
        return performance.filter(r => r.employeeId === employeeId);
    };

    return (
        <DataContext.Provider value={{
            employees,
            performance,
            hrUsers,
            addEmployee,
            addPerformance,
            getEmployeePerformance,
        }}>
            {children}
        </DataContext.Provider>
    );
};

export const useData = () => useContext(DataContext);
