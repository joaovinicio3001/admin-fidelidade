

import React, { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';

type SalesRow = Database['public']['Tables']['sales']['Row'];
type CustomerHistoryRow = Database['public']['Tables']['customer_history']['Row'];

interface ChartData {
    name: string;
    Vendas?: number;
    Emitidos?: number;
    Resgatados?: number;
}

// Helper to get the start of a date
const getStartOfDay = (date: Date) => {
    const newDate = new Date(date);
    newDate.setHours(0, 0, 0, 0);
    return newDate;
};

// Helper to get the end of a date
const getEndOfDay = (date: Date) => {
    const newDate = new Date(date);
    newDate.setHours(23, 59, 59, 999);
    return newDate;
};

// Helper to format date as YYYY-MM-DD
const toISODateString = (date: Date) => {
    return date.toISOString().split('T')[0];
};

const ReportsPage: React.FC = () => {
    const [salesData, setSalesData] = useState<ChartData[]>([]);
    const [pointsData, setPointsData] = useState<ChartData[]>([]);
    const [loading, setLoading] = useState(true);
    const notifier = useNotifier();

    const [startDate, setStartDate] = useState(() => {
        const date = new Date();
        date.setDate(date.getDate() - 6); // Default to last 7 days
        return getStartOfDay(date);
    });
    const [endDate, setEndDate] = useState(() => getEndOfDay(new Date()));

    const fetchReportData = useCallback(async (start: Date, end: Date) => {
        setLoading(true);
        
        const { data: sales, error: salesError } = await supabase
            .from('sales')
            .select('created_at, total')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString());

        const { data: history, error: historyError } = await supabase
            .from('customer_history')
            .select('created_at, type, points')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString());

        if (salesError || historyError) {
            console.error({ salesError, historyError });
            notifier.error("Erro ao carregar dados do relatório.");
            setLoading(false);
            return;
        }

        const aggregatedSales: { [key: string]: number } = {};
        const aggregatedPoints: { [key: string]: { Emitidos: number, Resgatados: number } } = {};

        // Aggregate data by day
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dayKey = new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit'});
            aggregatedSales[dayKey] = 0;
            aggregatedPoints[dayKey] = { Emitidos: 0, Resgatados: 0 };
        }

        ((sales as unknown as SalesRow[]) || []).forEach(sale => {
            const dayKey = new Date(sale.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            if (aggregatedSales[dayKey] !== undefined) {
                aggregatedSales[dayKey] += sale.total;
            }
        });

        ((history as unknown as CustomerHistoryRow[]) || []).forEach(item => {
            const dayKey = new Date(item.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            if (aggregatedPoints[dayKey] !== undefined) {
                if (item.type === 'earned') {
                    aggregatedPoints[dayKey].Emitidos += item.points;
                } else if (item.type === 'redeemed') {
                    aggregatedPoints[dayKey].Resgatados += item.points;
                }
            }
        });

        setSalesData(Object.keys(aggregatedSales).map(name => ({ name, Vendas: aggregatedSales[name] })));
        setPointsData(Object.keys(aggregatedPoints).map(name => ({ name, ...aggregatedPoints[name] })));

        setLoading(false);
    }, [notifier]);

    useEffect(() => {
        fetchReportData(startDate, endDate);
    }, [startDate, endDate, fetchReportData]);

    const handleFilter = () => {
        fetchReportData(startDate, endDate);
    };

    const renderChart = (title: string, data: ChartData[], keys: { key: string, color: string, name: string }[]) => (
        <div className="bg-surface/80 backdrop-blur-md border border-border p-6 rounded-xl shadow-lg">
            <h2 className="text-xl font-semibold text-text-main mb-4">{title}</h2>
            <ResponsiveContainer width="100%" height={300}>
                {loading ? <Spinner /> : (
                    <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                        <XAxis dataKey="name" stroke="var(--color-text-muted)" />
                        <YAxis stroke="var(--color-text-muted)" />
                        <Tooltip 
                            cursor={{fill: 'rgba(255, 176, 0, 0.1)'}} 
                            contentStyle={{ 
                                backgroundColor: 'var(--color-surface)', 
                                border: '1px solid var(--color-border)', 
                                borderRadius: '0.75rem' 
                            }} 
                        />
                        <Legend />
                        {keys.map(item => (
                            <Bar key={item.key} dataKey={item.key} name={item.name} stackId={keys.length > 1 ? "a" : undefined} fill={item.color} radius={[4, 4, 0, 0]} />
                        ))}
                    </BarChart>
                )}
            </ResponsiveContainer>
        </div>
    );

    return (
        <div>
            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
                <h1 className="text-4xl font-bold text-text-main">Relatórios</h1>
                <div className="flex gap-2 items-center">
                    <input type="date" value={toISODateString(startDate)} onChange={e => setStartDate(getStartOfDay(new Date(e.target.value)))} className="bg-surface border border-border rounded-lg py-2 px-3" />
                    <span className="text-text-muted">até</span>
                    <input type="date" value={toISODateString(endDate)} onChange={e => setEndDate(getEndOfDay(new Date(e.target.value)))} className="bg-surface border border-border rounded-lg py-2 px-3" />
                    <button onClick={handleFilter} disabled={loading} className="bg-primary hover:bg-primary-hover text-background font-bold py-2 px-4 rounded-lg transition-colors">Filtrar</button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {renderChart("Vendas por Período (R$)", salesData, [{ key: 'Vendas', color: '#3b82f6', name: 'Vendas' }])}
                {renderChart("Pontos por Período", pointsData, [
                    { key: 'Emitidos', color: '#34d399', name: 'Pontos Emitidos' },
                    { key: 'Resgatados', color: '#f87171', name: 'Pontos Resgatados' }
                ])}
            </div>
        </div>
    );
};

export default ReportsPage;