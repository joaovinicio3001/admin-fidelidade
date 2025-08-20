





import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import GoalCard from '../components/GoalCard';
import ProgressBar from '../components/ProgressBar';
import { Database } from '../lib/database.types';

type PrizesRow = Database['public']['Tables']['prizes']['Row'];
type SalesRow = Database['public']['Tables']['sales']['Row'];

interface GoalStats {
    totalCustomers: number;
    newCustomersToday: number;
    totalPrizes: number;
    prizesRedeemedToday: number;
    monthlySales: number;
    monthlySalesGoal: number;
}

const GoalsPage: React.FC = () => {
    const [stats, setStats] = useState<GoalStats>({
        totalCustomers: 0,
        newCustomersToday: 0,
        totalPrizes: 0,
        prizesRedeemedToday: 0,
        monthlySales: 0,
        monthlySalesGoal: 5000, // Example goal
    });
    const [loading, setLoading] = useState(true);
    const debounceTimeoutRef = useRef<number | null>(null);

    const fetchInitialData = useCallback(async () => {
        setLoading(true);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayISO = today.toISOString();

        const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const firstDayOfMonthISO = firstDayOfMonth.toISOString();

        // --- PARALLEL QUERIES ---
        const [
            { count: totalCustomersCount, error: totalCustomersError },
            { count: newCustomersTodayCount, error: newCustomersTodayError },
            { data: prizesData, error: prizesError },
            { count: redeemedTodayCount, error: redeemedTodayError },
            { data: monthlySalesData, error: monthlySalesError }
        ] = await Promise.all([
            supabase.from('customers').select('*', { count: 'exact', head: true }),
            supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
            supabase.from('prizes').select('stock'),
            supabase.from('customer_history').select('*', { count: 'exact', head: true }).eq('type', 'redeemed').gte('created_at', todayISO),
            supabase.from('sales').select('total').gte('created_at', firstDayOfMonthISO),
        ]);

        // --- ERROR HANDLING ---
        if (totalCustomersError || newCustomersTodayError || prizesError || redeemedTodayError || monthlySalesError) {
            console.error({ totalCustomersError, newCustomersTodayError, prizesError, redeemedTodayError, monthlySalesError });
            alert("Erro ao carregar os dados iniciais do painel de metas.");
            setLoading(false);
            return;
        }

        // --- DATA PROCESSING ---
        const totalPrizes = (prizesData || []).reduce((sum, prize) => sum + prize.stock, 0);
        const prizesRedeemedToday = redeemedTodayCount || 0;
        const monthlySales = (monthlySalesData || []).reduce((sum, sale) => sum + sale.total, 0);

        setStats(prev => ({
            ...prev,
            totalCustomers: totalCustomersCount || 0,
            newCustomersToday: newCustomersTodayCount || 0,
            totalPrizes: totalPrizes || 0,
            prizesRedeemedToday: prizesRedeemedToday,
            monthlySales,
        }));

        setLoading(false);
    }, []);


    useEffect(() => {
        // Fetch initial data on component mount
        fetchInitialData();

        const handleDbChange = () => {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
            }
            debounceTimeoutRef.current = window.setTimeout(() => {
                console.log('Debounced change received! Refetching data.');
                fetchInitialData();
            }, 1000); // 1 second debounce
        };

        // --- REAL-TIME SUBSCRIPTIONS ---
        const customersSubscription = supabase
            .channel('custom-all-channel-customers')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'customers' },
                handleDbChange
            )
            .subscribe();

        const historySubscription = supabase
            .channel('custom-all-channel-history')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'customer_history' },
                handleDbChange
            )
            .subscribe();

        const salesSubscription = supabase
            .channel('custom-all-channel-sales')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'sales' },
                handleDbChange
            )
            .subscribe();

        // --- CLEANUP ---
        return () => {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
            }
            supabase.removeChannel(customersSubscription);
            supabase.removeChannel(historySubscription);
            supabase.removeChannel(salesSubscription);
        };
    }, [fetchInitialData]);

    if (loading && stats.totalCustomers === 0) { // Only show full-page spinner on initial load
        return <div className="flex justify-center items-center h-full"><Spinner size="lg" /></div>;
    }

    return (
        <div className="goals-page">
            <h1 className="text-4xl font-bold text-text-main mb-8">Painel de Metas</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <GoalCard title="Total de Clientes" value={stats.totalCustomers} icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                } />
                <GoalCard title="Novos Clientes (Hoje)" value={stats.newCustomersToday} icon={
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                } />
                <GoalCard title="Total de Prêmios (Estoque)" value={stats.totalPrizes} icon={
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 8V6a2 2 0 012-2h2a2 2 0 012 2v2m-6 0h6m-6 0H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-2m-6 0V6a2 2 0 012-2h2a2 2 0 012 2v2" />
                    </svg>
                } />
                <GoalCard title="Prêmios Resgatados (Hoje)" value={stats.prizesRedeemedToday} icon={
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                    </svg>
                } />
            </div>

            <div className="bg-surface/80 backdrop-blur-md border border-border p-8 rounded-xl shadow-lg">
                <h2 className="text-2xl font-bold text-text-main mb-6">Metas de Vendas Mensais</h2>
                <ProgressBar
                    label="Progresso de Vendas do Mês"
                    currentValue={stats.monthlySales}
                    goalValue={stats.monthlySalesGoal}
                    format="currency"
                />
                 {/* You can add more progress bars for other goals here */}
            </div>

        </div>
    );
};

export default GoalsPage;