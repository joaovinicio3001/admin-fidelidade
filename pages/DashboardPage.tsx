


import React, { useEffect, useState } from 'react';
import DashboardCard from '../components/DashboardCard';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';

type SalesRow = Database['public']['Tables']['sales']['Row'];
type CustomersRow = Database['public']['Tables']['customers']['Row'];
type CustomerHistoryRow = Database['public']['Tables']['customer_history']['Row'];

interface DashboardStats {
    salesToday: number;
    newCustomers: number;
    pointsIssued: number;
    prizesRedeemed: number;
}

type RecentActivity = {
  id: number;
  type: 'earned' | 'redeemed';
  points: number;
  customerName: string;
  description: string;
  created_at: string;
};

const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>({
    salesToday: 0,
    newCustomers: 0,
    pointsIssued: 0,
    prizesRedeemed: 0,
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const notifier = useNotifier();

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayISO = today.toISOString();
      
      const [salesRes, customersRes, historyRes, activityRes] = await Promise.all([
          supabase.from('sales').select('total').gte('created_at', todayISO),
          supabase.from('customers').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
          supabase.from('customer_history').select('type, points').gte('created_at', todayISO),
          supabase.from('customer_history').select('id, type, points, description, created_at, customers(name)').order('created_at', { ascending: false }).limit(5)
      ]);
      
      const { data: salesData, error: salesError } = salesRes;
      const { count: customersCount, error: customersError } = customersRes;
      const { data: historyData, error: historyError } = historyRes;
      const { data: activityData, error: activityError } = activityRes;

      if (salesError || customersError || historyError || activityError) {
        console.error('Error fetching dashboard stats:', { salesError, customersError, historyError, activityError });
        notifier.error("Erro ao carregar dados do dashboard.");
        setLoading(false);
        return;
      }

      const salesToday = (salesData || []).reduce((sum, sale) => sum + sale.total, 0);
      const pointsIssued = (historyData || []).filter(h => h.type === 'earned').reduce((sum, h) => sum + h.points, 0);
      const prizesRedeemed = (historyData || []).filter(h => h.type === 'redeemed').length;

      setStats({
        salesToday,
        newCustomers: customersCount || 0,
        pointsIssued,
        prizesRedeemed,
      });

      if (activityData) {
        const formattedActivity: RecentActivity[] = activityData.map(item => ({
            id: item.id,
            type: item.type,
            points: item.points,
            customerName: item.customers?.name || 'Cliente anônimo',
            description: item.description,
            created_at: item.created_at,
        }));
        setRecentActivity(formattedActivity);
      }

      setLoading(false);
    };

    fetchStats();
  }, [notifier]);
  
  if (loading) {
      return <div className="flex justify-center items-center h-full"><Spinner size="lg" /></div>
  }

  return (
    <div>
        <h1 className="text-4xl font-bold text-text-main mb-8">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <DashboardCard title="Vendas Hoje" value={`R$ ${stats.salesToday.toFixed(2)}`} color="bg-blue-600" icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v.01" /></svg>} />
            <DashboardCard title="Novos Clientes" value={`${stats.newCustomers}`} color="bg-green-600" icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>} />
            <DashboardCard title="Pontos Emitidos" value={`${stats.pointsIssued}`} color="bg-yellow-500" icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.05 10.1c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.95-.69L11.049 2.927z" /></svg>} />
            <DashboardCard title="Prêmios Resgatados" value={`${stats.prizesRedeemed}`} color="bg-red-600" icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 8V6a2 2 0 012-2h2a2 2 0 012 2v2m-6 0h6m-6 0H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-2m-6 0V6a2 2 0 012-2h2a2 2 0 012 2v2" /></svg>} />
        </div>
        <div className="bg-surface/80 backdrop-blur-md border border-border rounded-xl p-6 shadow-lg">
            <h2 className="text-xl font-semibold text-text-main mb-4">Atividade Recente</h2>
            <ul className="space-y-3">
                {recentActivity.map(activity => (
                     <li key={activity.id} className={`p-4 rounded-lg flex justify-between items-center ${activity.type === 'earned' ? 'bg-green-900/20' : 'bg-red-900/20'}`}>
                        <div>
                            <p className="font-semibold text-text-main">
                                <span className="font-bold text-primary">{activity.customerName}</span> {activity.type === 'earned' ? 'ganhou' : 'resgatou'}
                            </p>
                            <p className="text-xs text-text-muted">{activity.description}</p>
                        </div>
                        <div className={`font-bold text-lg ${activity.type === 'earned' ? 'text-green-400' : 'text-red-400'}`}>
                            {activity.type === 'earned' ? '+' : '-'}{activity.points} pontos
                        </div>
                    </li>
                ))}
                 {recentActivity.length === 0 && <p className="text-center text-text-muted py-4">Nenhuma atividade recente.</p>}
            </ul>
        </div>
    </div>
  );
};

export default DashboardPage;