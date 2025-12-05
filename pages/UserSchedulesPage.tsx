import React, { useState, useMemo } from 'react';
import { User, Allocation } from '../types';
import Card from '../components/Card';

interface UserSchedulesPageProps {
    user: User;
    allocations: Allocation[];
    tripLabels: { departure: string; arrival: string };
    tripPrice: number;
    onNavigateToPlanning: () => void;
    currentDate: Date;
    onMonthChange: (date: Date) => void;
}

const UserSchedulesPage: React.FC<UserSchedulesPageProps> = ({
    user,
    allocations,
    tripLabels,
    tripPrice,
    onNavigateToPlanning,
    currentDate,
    onMonthChange,
}) => {
    const [showMyBookingsOnly, setShowMyBookingsOnly] = useState(false);

    const handleMonthChange = (offset: number) => {
        const newDate = new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() + offset, 1));
        onMonthChange(newDate);
    };

    const monthTitle = currentDate.toLocaleString('default', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    const filteredAllocations = useMemo(() => {
        const year = currentDate.getUTCFullYear();
        const month = currentDate.getUTCMonth() + 1; // 1-based for comparison with YYYY-MM-DD

        return allocations
            .filter(alloc => {
                if (!alloc || typeof alloc.date !== 'string') return false;
                const parts = alloc.date.split('-').map(Number);
                if (parts.length < 2) return false;
                const [allocYear, allocMonth] = parts;
                if (allocYear !== year || allocMonth !== month) return false;

                const isUserTraveling = Array.isArray(alloc.travelers) && alloc.travelers.some(t => t && typeof t.id === 'number' && t.id === user.id);
                const isUserBooking = alloc.bookerId === user.id;
                return isUserTraveling && (!showMyBookingsOnly || isUserBooking);
            })
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [allocations, user.id, showMyBookingsOnly, currentDate]);

    const bookingsCount = filteredAllocations.filter(a => a.bookerId === user.id).length;
    const monthlyExpense = bookingsCount * tripPrice;

    return (
        <div className="space-y-8">
            <Card>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex-grow">
                        <h2 className="text-2xl font-bold text-slate-800">My Trip Schedule & Expenses</h2>
                        <p className="text-slate-600 mt-2">Displaying schedule for <span className="font-semibold text-indigo-600">{monthTitle}</span>.</p>
                    </div>
                    <button
                        onClick={onNavigateToPlanning}
                        className="border border-indigo-600 text-indigo-600 font-semibold px-6 py-3 rounded-full hover:bg-indigo-50 transition-colors w-full sm:w-auto"
                    >
                        Plan My Trip
                    </button>
                </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">
                    <Card>
                        <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-4">
                            <h3 className="text-xl font-bold text-slate-800">My Travel Schedule</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={() => handleMonthChange(-1)} className="px-3 py-1 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">&lt; Prev</button>
                                <button onClick={() => handleMonthChange(1)} className="px-3 py-1 bg-slate-200 rounded-lg hover:bg-slate-300 font-semibold">Next &gt;</button>
                            </div>
                        </div>

                        <div className="flex items-center mb-4">
                            <input
                                id="filter-bookings"
                                type="checkbox"
                                checked={showMyBookingsOnly}
                                onChange={(e) => setShowMyBookingsOnly(e.target.checked)}
                                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                            />
                            <label htmlFor="filter-bookings" className="ml-2 block text-sm font-medium text-slate-700">
                                Show only trips I'm booking
                            </label>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-slate-50 border-b">
                                        <th className="p-3 text-sm font-semibold text-slate-600">Date</th>
                                        <th className="p-3 text-sm font-semibold text-slate-600">Trip From</th>
                                        <th className="p-3 text-sm font-semibold text-slate-600">Booker</th>
                                        <th className="p-3 text-sm font-semibold text-slate-600">Traveling With</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAllocations.length > 0 ? filteredAllocations.map(alloc => (
                                        <tr key={alloc.date} className="border-b">
                                            <td className="p-3 font-semibold text-slate-800">{alloc.date}</td>
                                            <td className="p-3">
                                                <span className={`inline-block px-3 py-1 text-sm font-semibold rounded-full text-white ${alloc.tripType === tripLabels.departure ? 'bg-blue-500' : 'bg-violet-400'
                                                    }`}>
                                                    {alloc.tripType || '—'}
                                                </span>
                                            </td>
                                            <td className="p-3">
                                                {alloc.bookerId === user.id ? (
                                                    <span className="font-bold text-green-600">You!</span>
                                                ) : (
                                                    <span className="text-indigo-600">{alloc.bookerName || '—'}</span>
                                                )}
                                            </td>
                                            <td className="p-3 text-slate-500">
                                                {(Array.isArray(alloc.travelers) ? alloc.travelers.filter(t => t.id !== user.id).map(t => t.name) : []).join(', ') || 'None'}
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={4} className="text-center py-8 text-slate-500">
                                                No schedules found for this month.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>

                <Card>
                    <h3 className="text-xl font-bold text-slate-800">My Monthly Expense</h3>
                    <p className="text-slate-500 text-sm mt-1">For {monthTitle}</p>
                    <p className="text-3xl font-bold text-emerald-600 mt-2">₹{monthlyExpense.toFixed(2)}</p>
                    <p className="text-slate-500 text-sm mt-1">{bookingsCount} bookings × ₹{tripPrice.toFixed(2)}/trip</p>
                </Card>
            </div>
        </div>
    );
};

export default UserSchedulesPage;
