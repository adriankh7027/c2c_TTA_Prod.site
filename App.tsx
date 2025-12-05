// src/App.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { User, Role, Plan, Allocation, SystemSettings } from './types';
import * as api from './services/apiService';
import LoginPage from './pages/LoginPage';
import UserDashboard from './pages/UserDashboard';
import UserSchedulesPage from './pages/UserSchedulesPage';
import AdminDashboard from './pages/AdminDashboard';
import SystemAdminDashboard from './pages/SystemAdminDashboard';
import Header from './components/Header';
import SuccessBanner from './components/SuccessBanner';
import AboutPage from './pages/AboutPage';
import LoadingOverlay from './components/LoadingOverlay';
import EditProfilePage from './pages/EditProfilePage';

const App: React.FC = () => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [plans, setPlans] = useState<Plan[]>([]);
    const [allocations, setAllocations] = useState<Allocation[]>([]);
    const [holidays, setHolidays] = useState<string[]>([]);
    const [settings, setSettings] = useState<SystemSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [updatedUsers, setUpdatedUsers] = useState<string[]>([]);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [view, setView] = useState<'login' | 'about'>('login');
    const [loggedInView, setLoggedInView] = useState<'dashboard' | 'profile'>('dashboard');
    const [userDashboardDate, setUserDashboardDate] = useState<Date>(new Date());
    const [adminSelectedDate, setAdminSelectedDate] = useState<Date>(new Date());

    // which sub-view the user sees: planning (calendar) or schedules (table/expenses)
    const [userView, setUserView] = useState<'planning' | 'schedules'>('planning');

    const showSuccess = (message: string) => {
        setSuccessMessage(message);
    };

    const loadInitialData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [fetchedUsers, fetchedSettings] = await Promise.all([
                api.fetchUsers(),
                api.fetchSystemSettings()
            ]);
            setUsers(fetchedUsers);
            setSettings(fetchedSettings);
        } catch (error) {
            console.error("Failed to fetch initial data", error);
            alert("Could not connect to the server. Please ensure the backend API is running.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    const loadDashboardData = useCallback(async () => {
        if (!settings || !currentUser) return;

        let yearToFetch: number;
        let monthToFetch: number;

        if (currentUser.role === Role.User) {
            yearToFetch = userDashboardDate.getFullYear();
            monthToFetch = userDashboardDate.getMonth() + 1; // API expects 1-based month
        } else {
            // Admin roles fetch based on the admin's selected date in the UI.
            yearToFetch = adminSelectedDate.getFullYear();
            monthToFetch = adminSelectedDate.getMonth() + 1;
        }

        setIsLoading(true);
        try {
            const [fetchedPlans, fetchedAllocations, fetchedHolidays, fetchedUpdatedUsers] = await Promise.all([
                api.fetchPlans(yearToFetch, monthToFetch),
                api.fetchAllocations(yearToFetch, monthToFetch),
                api.fetchHolidays(),
                api.fetchUpdatedUsers()
            ]);
            setPlans(fetchedPlans);
            setAllocations(fetchedAllocations);
            setHolidays(fetchedHolidays);
            setUpdatedUsers(fetchedUpdatedUsers);
        } catch (error) {
            console.error("Failed to load dashboard data", error);
        } finally {
            setIsLoading(false);
        }
    }, [settings, currentUser, userDashboardDate, adminSelectedDate]);


    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);

    useEffect(() => {
        if (!settings) return;
        const today = new Date();

        const targetMonth = settings.allocateForCurrentMonth ? today.getMonth() : today.getMonth() + 1;
        const initialDate = new Date(today.getFullYear(), targetMonth, 1);

        setUserDashboardDate(initialDate);
        setAdminSelectedDate(initialDate);
    }, [settings]);

    useEffect(() => {
        if (currentUser && settings) {
            loadDashboardData();
        }
    }, [currentUser, settings, userDashboardDate, adminSelectedDate, loadDashboardData]);

    const handleLogin = async (identifier: string, pin: string): Promise<User> => {
        try {
            const user = await api.apiLogin(identifier, pin);
            setCurrentUser(user);
            sessionStorage.setItem('trip_planner_currentUser', JSON.stringify(user));
            showSuccess(`Welcome, ${user.name}!`);
            setLoggedInView('dashboard');
            return user;
        } catch (error) {
            console.error('Login failed', error);
            throw error;
        }
    };

    const handleLogout = () => {
        setCurrentUser(null);
        sessionStorage.removeItem('trip_planner_currentUser');
        setView('login');
        setLoggedInView('dashboard');
        setUserView('planning'); // reset user view when logging out
    };

    const handleUpdateUser = async (updatedUserData: User, newPin?: string, currentPin?: string) => {
        if (!currentUser) return;
        try {
            const { id, pin, ...userDataPayload } = updatedUserData;
            await api.updateUser(updatedUserData.id, {
                ...userDataPayload,
                newPin,
                currentPin,
                actorUserId: currentUser.id
            });
            const updatedUsers = await api.fetchUsers();
            setUsers(updatedUsers);

            if (currentUser.id === updatedUserData.id) {
                const refreshedUser = updatedUsers.find(u => u.id === updatedUserData.id);
                if (refreshedUser) {
                    setCurrentUser(refreshedUser);
                    sessionStorage.setItem('trip_planner_currentUser', JSON.stringify(refreshedUser));
                }
            }
            showSuccess('User updated successfully!');
        } catch (error) {
            alert('Failed to update user. The current PIN may be incorrect.');
        }
    };

    const handleAddUser = async (newUser: Omit<User, 'id' | 'pin'>) => {
        if (!currentUser) return;
        try {
            await api.addUser({ ...newUser, actorUserId: currentUser.id });
            setUsers(await api.fetchUsers());
            showSuccess('User added successfully!');
        } catch (error) {
            alert('Failed to add user.');
        }
    };

    const handleDeleteUser = async (userId: number) => {
        if (window.confirm('Are you sure you want to delete this user?')) {
            try {
                await api.deleteUser(userId);
                setUsers(await api.fetchUsers());
                showSuccess('User deleted successfully!');
            } catch (error) {
                alert('Failed to delete user.');
            }
        }
    };

    const handleSubmitPlan = async (plan: Omit<Plan, 'userName'>) => {
        try {
            await api.submitPlan(plan);
            await loadDashboardData();
            showSuccess('Plan submitted successfully!');
        } catch (error) {
            alert('Failed to submit plan.');
        }
    };

    const handleAllocate = async (year: number, month: number) => {
        if (!currentUser || !settings) {
            alert('Cannot generate allocations. Missing required data.');
            return;
        }
        setIsLoading(true);
        try {
            const newAllocations = await api.generateAllocations({ actorUserId: currentUser.id, year, month });
            setAllocations(newAllocations);

            const fetchedUpdatedUsers = await api.fetchUpdatedUsers();
            setUpdatedUsers(fetchedUpdatedUsers);

            showSuccess('Allocations generated successfully!');
        } catch (error) {
            console.error("Failed to generate allocations from API", error);
            alert('Failed to generate allocations.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateHolidays = async (newHolidays: string[]) => {
        if (!currentUser) return;
        try {
            await api.updateHolidays({ holidayDates: newHolidays, actorUserId: currentUser.id });
            setHolidays(newHolidays);
            showSuccess('Holidays updated successfully!');
        } catch (error) {
            alert('Failed to update holidays.');
        }
    };

    const handleUpdateSettings = async (newSettings: SystemSettings) => {
        if (!currentUser) return;
        try {
            await api.updateSystemSettings({ ...newSettings, actorUserId: currentUser.id });
            setSettings(newSettings);
            showSuccess('Settings saved successfully!');
        } catch (error) {
            alert('Failed to save settings.');
        }
    };

    const renderDashboard = () => {
        if (!currentUser || !settings) return null; // Loading is handled by the overlay

        if (loggedInView === 'profile' && currentUser.role === Role.User) {
            return (
                <EditProfilePage
                    user={currentUser}
                    onUpdateUser={handleUpdateUser}
                    onBack={() => setLoggedInView('dashboard')}
                />
            );
        }

        switch (currentUser.role) {
            case Role.User:
                if (userView === 'schedules') {
                    return (
                        <UserSchedulesPage
                            user={currentUser}
                            allocations={allocations.filter(a => a.isActive !== false)}
                            tripLabels={{ departure: settings.departureLabel, arrival: settings.arrivalLabel }}
                            tripPrice={settings.tripPrice}
                            onNavigateToPlanning={() => setUserView('planning')}
                            currentDate={userDashboardDate}
                            onMonthChange={(d) => setUserDashboardDate(d)}
                        />
                    );
                }

                return (
                    <UserDashboard
                        user={currentUser}
                        plans={plans}
                        allocations={allocations}
                        onSubmitPlan={handleSubmitPlan}
                        tripLabels={{ departure: settings.departureLabel, arrival: settings.arrivalLabel }}
                        tripPrice={settings.tripPrice}
                        holidays={holidays}
                        currentDate={userDashboardDate}
                        onMonthChange={(d) => setUserDashboardDate(d)}
                        onNavigateToSchedules={() => setUserView('schedules')}
                    />
                );
            case Role.AllocationAdmin:
                return (
                    <AdminDashboard
                        plans={plans}
                        allocations={allocations}
                        onAllocate={handleAllocate}
                        isLoading={isLoading}
                        updatedUsers={updatedUsers}
                        tripLabels={{ departure: settings.departureLabel, arrival: settings.arrivalLabel }}
                        holidays={holidays}
                        onUpdateHolidays={handleUpdateHolidays}
                        selectedDate={adminSelectedDate}
                        onDateChange={setAdminSelectedDate}
                    />
                );
            case Role.SystemAdmin:
                return (
                    <SystemAdminDashboard
                        currentUser={currentUser}
                        users={users}
                        onAddUser={handleAddUser}
                        onUpdateUser={handleUpdateUser}
                        onDeleteUser={handleDeleteUser}
                        settings={settings}
                        onUpdateSettings={handleUpdateSettings}
                    />
                );
            default:
                return null;
        }
    };

    const renderContent = () => {
        if (isLoading && !settings) {
            return <LoadingOverlay isLoading={true} />;
        }

        if (view === 'about') {
            return <AboutPage onBack={() => setView('login')} />;
        }

        if (!currentUser) {
            return (
                <LoginPage
                    users={users}
                    onLogin={handleLogin}
                    userListViewEnabled={settings?.userListViewEnabled ?? false}
                    onShowAbout={() => setView('about')}
                />
            );
        }

        return (
            <>
                <Header
                    currentUser={currentUser}
                    onLogout={handleLogout}
                    onProfileClick={
                        currentUser.role === Role.User
                            ? () => setLoggedInView('profile')
                            : undefined
                    }
                />
                {/* UPDATED: wider centered content to reduce big side margins like your preferred screenshot */}
                <main  className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pt-12">
                    {renderDashboard()}
                </main>
            </>
        );
    };

    return (
        <div className="bg-slate-50 min-h-screen text-slate-900">
            <LoadingOverlay isLoading={isLoading} />
            {successMessage && (
                <SuccessBanner
                    message={successMessage}
                    onClose={() => setSuccessMessage(null)}
                />
            )}
            {renderContent()}
        </div>
    );
};

export default App;
