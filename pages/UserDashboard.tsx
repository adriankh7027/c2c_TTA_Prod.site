import React, { useState, useEffect, useMemo } from 'react';
import { User, Plan, Allocation } from '../types';
import Card from '../components/Card';
import Calendar from '../components/Calendar';

interface UserDashboardProps {
    user: User;
    plans: Plan[];
    allocations: Allocation[]; // kept for parity with Form B
    onSubmitPlan: (plan: Omit<Plan, 'userName'>) => void;
    tripLabels: { departure: string; arrival: string };
    tripPrice: number;
    holidays: string[];
    currentDate: Date;
    onMonthChange: (date: Date) => void;
    onNavigateToSchedules?: () => void; // new prop so header button can navigate
}

const UserDashboard: React.FC<UserDashboardProps> = ({
    user,
    plans,
    allocations,
    onSubmitPlan,
    tripLabels,
    tripPrice,
    holidays,
    currentDate,
    onMonthChange,
    onNavigateToSchedules,
}) => {
    const [selectedDays, setSelectedDays] = useState<number[]>([]);

    // Use UTC-safe / 1-based month logic similar to Form A fixes
    const currentMonthOneBased = useMemo(() => currentDate.getUTCMonth() + 1, [currentDate]);
    const currentYear = useMemo(() => currentDate.getUTCFullYear(), [currentDate]);

    useEffect(() => {
        const planForMonth = plans.find(p =>
            p.userId === user.id &&
            p.year === currentYear &&
            p.month === currentMonthOneBased
        );
        setSelectedDays(planForMonth?.selectedDays || []);
    }, [plans, user.id, currentYear, currentMonthOneBased]);

    const handleDayClick = (day: number) => {
        setSelectedDays(prev =>
            prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort((a, b) => a - b)
        );
    };

    const handleSubmit = () => {
        const plan: Omit<Plan, 'userName'> = {
            userId: user.id,
            month: currentMonthOneBased,
            year: currentYear,
            selectedDays,
        };
        onSubmitPlan(plan);
    };

    const handleMonthChange = (offset: number) => {
        // create new UTC date to avoid timezone shifts
        const newDate = new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() + offset, 1));
        onMonthChange(newDate);
    };

    const monthTitle = currentDate.toLocaleString('default', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    return (
        <div className="space-y-8">
            {/* Welcome card with top-right button like Form A */}
            <Card>
                <div className="flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800">Welcome, {user.name}!</h2>
                        <p className="text-slate-600 mt-2">Here is your dashboard for trip planning.</p>
                    </div>
                    <button
                        onClick={() => onNavigateToSchedules && onNavigateToSchedules()}
                        className="border border-indigo-600 text-indigo-600 font-semibold px-6 py-3 rounded-full hover:bg-indigo-50 transition-colors"
                    >
                        View My Schedule
                    </button>
                </div>
            </Card>

            {/* Calendar / Trip Planning card (visual matches Form A) */}
            <Card>
                <div className="flex justify-between items-center mb-1">
                    <div>
                        <h3 className="text-xl font-bold text-slate-800">Trip Planning for {monthTitle}</h3>
                        <p className="text-sm text-slate-500">Select the days you are available for travel. Click "Submit Plan" to confirm.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={() => handleMonthChange(-1)} className="px-3 py-1 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">&lt; Prev</button>
                        <button onClick={() => handleMonthChange(1)} className="px-3 py-1 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">Next &gt;</button>
                    </div>
                </div>

                <div className="mt-6">
                    <Calendar
                        month={currentDate.getUTCMonth()}
                        year={currentDate.getUTCFullYear()}
                        selectedDays={selectedDays}
                        onDayClick={handleDayClick}
                        holidays={holidays}
                    />
                </div>

                <button
                    onClick={handleSubmit}
                    className="mt-6 w-full bg-indigo-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-indigo-700 transition-colors"
                >
                    Submit Plan for {monthTitle}
                </button>
            </Card>
        </div>
    );
};

export default UserDashboard;
