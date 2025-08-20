



import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Customer, Prize, CustomerHistory } from '../types';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

type PrizeRow = Database['public']['Tables']['prizes']['Row'];
type CustomerRow = Database['public']['Tables']['customers']['Row'];
type CustomerHistoryRow = Database['public']['Tables']['customer_history']['Row'];
type CustomerUpdate = Database['public']['Tables']['customers']['Update'];
type CustomerHistoryInsert = Database['public']['Tables']['customer_history']['Insert'];

// Utils
const formatCPF = (value: string): string => {
    return value.replace(/\D/g, '').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})/, '$1-$2').substring(0, 14);
};

const formatPhone = (value: string): string => {
    return value.replace(/\D/g, '').replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2').substring(0, 15);
};

const PontuationPage: React.FC = () => {
    const [prizes, setPrizes] = useState<Prize[]>([]);
    const [loadingPrizes, setLoadingPrizes] = useState(true);
    
    const [searchTerm, setSearchTerm] = useState('');
    const [searchType, setSearchType] = useState<'name' | 'cpf' | 'phone' | 'loyaltyCard'>('name');
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [searchLoading, setSearchLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    
    const [activeTab, setActiveTab] = useState<'pontuar' | 'extrato' | 'resgatar'>('pontuar');
    const [pointsToAdd, setPointsToAdd] = useState<string>('');
    const [pointDescription, setPointDescription] = useState('');

    const [isRedeemModalOpen, setRedeemModalOpen] = useState(false);
    const [prizeToRedeem, setPrizeToRedeem] = useState<Prize | null>(null);

    const location = useLocation();
    const notifier = useNotifier();

    const inputStyles = "block w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";
    
    const fetchPrizes = useCallback(async () => {
        setLoadingPrizes(true);
        const { data, error } = await supabase.from('prizes').select('id, created_at, name, points_required, stock, image_url').order('points_required');
        if (error) {
            notifier.error('Erro ao carregar prêmios.');
            setLoadingPrizes(false);
            return;
        }
        setPrizes((data || []).map((p) => ({
            id: p.id,
            createdAt: p.created_at,
            name: p.name,
            pointsRequired: p.points_required,
            stock: p.stock,
            imageUrl: p.image_url || '',
        })));
        setLoadingPrizes(false);
    }, [notifier]);


    useEffect(() => {
        fetchPrizes();
    }, [fetchPrizes]);

    useEffect(() => {
        if (location.hash === '#resgatar' && selectedCustomer) {
            setActiveTab('resgatar');
        }
    }, [location, selectedCustomer]);

    const refreshSelectedCustomer = async (customerId: string) => {
        const { data: customerData, error: customerError } = await supabase.from('customers').select('id, created_at, name, cpf, phone, email, loyalty_card, points').eq('id', customerId).single();
        if (customerError || !customerData) {
            setSelectedCustomer(null);
            return;
        }

        const { data: historyData, error: historyError } = await supabase.from('customer_history').select('created_at, type, points, description').eq('customer_id', customerId).order('created_at', { ascending: false });
        
        const history = (historyData || []).map((h) => ({ date: new Date(h.created_at).toLocaleDateString('pt-BR'), type: h.type, points: h.points, description: h.description }));
        
        const typedCustomerData = customerData;
        const customerWithHistory: Customer = {
            id: typedCustomerData.id,
            createdAt: typedCustomerData.created_at,
            name: typedCustomerData.name,
            cpf: typedCustomerData.cpf || '',
            phone: typedCustomerData.phone || '',
            email: typedCustomerData.email || '', 
            loyaltyCard: typedCustomerData.loyalty_card || '',
            points: typedCustomerData.points,
            history
        };
        
        setSelectedCustomer(customerWithHistory);
    };

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchTerm) {
            setSelectedCustomer(null);
            return;
        }
        setSearchLoading(true);
        setSelectedCustomer(null);

        const strippedSearch = searchTerm.replace(/\D/g, '');
        const orConditions = [`name.ilike.%${searchTerm}%`];
        if (strippedSearch) {
             orConditions.push(`cpf.eq.${strippedSearch}`);
             orConditions.push(`phone.eq.${strippedSearch}`);
        }
        orConditions.push(`loyalty_card.eq.${searchTerm}`);
        
        const { data, error } = await supabase
            .from('customers')
            .select('id, created_at, name, cpf, phone, email, loyalty_card, points')
            .or(orConditions.join(','))
            .limit(1);

        if (error) {
            console.error(error);
            notifier.error('Erro ao buscar cliente.');
        } else if (!data || data.length === 0) {
            notifier.info('Cliente não encontrado.');
        } else {
           const customerData = data[0];
           await refreshSelectedCustomer(customerData.id);
           if (location.hash === '#resgatar') {
               setActiveTab('resgatar');
           } else {
               setActiveTab('pontuar');
           }
        }
        setSearchLoading(false);
    };

    const handleAddPoints = async () => {
        const points = parseInt(pointsToAdd, 10);
        if (!selectedCustomer || !pointsToAdd || isNaN(points) || points <= 0 || !pointDescription) {
            notifier.error("Selecione um cliente, insira uma quantidade de pontos positiva e uma descrição.");
            return;
        }
    
        setActionLoading(true);
    
        try {
            const newTotalPoints = selectedCustomer.points + points;
            const customerUpdatePayload: CustomerUpdate = { points: newTotalPoints };
            const { error: updateError } = await supabase.from('customers').update(customerUpdatePayload).eq('id', selectedCustomer.id);
    
            if (updateError) throw updateError;
    
            const historyInsertPayload: CustomerHistoryInsert = {
                customer_id: selectedCustomer.id, type: 'earned', points: points, description: pointDescription
            };
            const { error: historyError } = await supabase.from('customer_history').insert([historyInsertPayload]);
    
            if (historyError) {
                // Attempt to revert points, but notify user anyway
                await supabase.from('customers').update({ points: selectedCustomer.points }).eq('id', selectedCustomer.id);
                throw new Error(`Pontos do cliente revertidos. Erro ao registrar o histórico: ${historyError.message}`);
            }
    
            notifier.success(`${points} pontos adicionados para ${selectedCustomer.name}!`);
            setPointsToAdd('');
            setPointDescription('');
            await refreshSelectedCustomer(selectedCustomer.id);
    
        } catch (error: any) {
            notifier.error(`Erro ao adicionar pontos: ${parseSupabaseError(error)}`);
        } finally {
            setActionLoading(false);
        }
    };

    const handleRedeemPrize = async () => {
        if (!selectedCustomer || !prizeToRedeem) {
            notifier.error("Erro: Cliente ou prêmio não selecionado.");
            return;
        }
        if (selectedCustomer.points < prizeToRedeem.pointsRequired) {
            notifier.error("Cliente não tem pontos suficientes.");
            return;
        }
        if (prizeToRedeem.stock <= 0) {
            notifier.error("Prêmio sem estoque.");
            return;
        }
    
        setActionLoading(true);
        try {
            const { error } = await supabase.rpc('redeem_prize', {
                p_customer_id: selectedCustomer.id,
                p_prize_id: prizeToRedeem.id
            });
    
            if (error) throw error;
    
            notifier.success(`Prêmio '${prizeToRedeem.name}' resgatado com sucesso!`);
            await refreshSelectedCustomer(selectedCustomer.id);
            await fetchPrizes(); // Refresh prize stock
        } catch (error: any) {
            notifier.error(`Erro ao resgatar prêmio: ${parseSupabaseError(error)}`);
            console.error('RPC Error:', error);
        } finally {
            setRedeemModalOpen(false);
            setPrizeToRedeem(null);
            setActionLoading(false);
        }
    };

    const handleSearchTermChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value;
        if (searchType === 'cpf') {
            value = formatCPF(value);
        } else if (searchType === 'phone') {
            value = formatPhone(value);
        }
        setSearchTerm(value);
    };

    const memoizedSearchTerm = useMemo(() => {
        if (searchType === 'cpf') return formatCPF(searchTerm);
        if (searchType === 'phone') return formatPhone(searchTerm);
        return searchTerm;
    }, [searchTerm, searchType]);

    const tabButtonClasses = (tabName: 'pontuar' | 'extrato' | 'resgatar') =>
        `py-3 px-4 font-semibold text-sm border-b-2 transition-colors ${
        activeTab === tabName
            ? 'border-primary text-primary'
            : 'border-transparent text-text-muted hover:text-text-main'
        }`;

    const renderPontuarTab = () => (
        <div className="max-w-md mx-auto">
            <h3 className="text-xl font-semibold text-text-main mb-4 text-center">Adicionar Pontos Manualmente</h3>
            <div className="space-y-4">
                <div>
                    <label htmlFor="points" className="block text-sm font-medium text-text-muted mb-1">Pontos a Adicionar</label>
                    <input type="number" id="points" value={pointsToAdd} onChange={e => setPointsToAdd(e.target.value)} placeholder="Ex: 100"
                        className={inputStyles}
                    />
                </div>
                 <div>
                    <label htmlFor="description" className="block text-sm font-medium text-text-muted mb-1">Motivo / Descrição</label>
                    <input type="text" id="description" value={pointDescription} onChange={e => setPointDescription(e.target.value)} placeholder="Ex: Bonificação especial"
                        className={inputStyles}
                    />
                </div>
                <div className="pt-2">
                    <button onClick={handleAddPoints} disabled={actionLoading} className="w-full bg-primary hover:bg-primary-hover text-background font-bold py-3 px-4 rounded-lg transition-colors flex justify-center items-center disabled:bg-primary-hover">
                        {actionLoading ? <Spinner size="sm" /> : 'Confirmar'}
                    </button>
                </div>
            </div>
        </div>
    );
    
    const renderExtratoTab = () => {
        if (!selectedCustomer || !selectedCustomer.history) return null;
        return (
            <div>
                <h3 className="text-xl font-semibold text-text-main mb-4">Histórico de Transações</h3>
                <ul className="max-h-96 overflow-y-auto space-y-3 pr-2">
                    {selectedCustomer.history.length > 0 ? (
                        selectedCustomer.history.map((h, i) => (
                           <li key={i} className={`p-4 rounded-lg flex justify-between items-center ${h.type === 'earned' ? 'bg-green-100' : 'bg-red-100'}`}>
                               <div>
                                   <p className="font-semibold text-text-main">{h.description}</p>
                                   <p className="text-xs text-text-muted">{h.date}</p>
                               </div>
                               <div className={`font-bold text-lg ${h.type === 'earned' ? 'text-green-700' : 'text-red-700'}`}>
                                   {h.type === 'earned' ? '+' : '-'}{h.points}
                               </div>
                           </li>
                        ))
                    ) : (
                        <p className="text-text-muted text-center py-8">Nenhum histórico para exibir.</p>
                    )}
                </ul>
            </div>
        );
    }
    
    const renderResgatarTab = () => {
        if (loadingPrizes) return <div className="flex justify-center items-center h-64"><Spinner size="lg" /></div>;
        if (!selectedCustomer) return null;

        return (
            <div>
                <h3 className="text-xl font-semibold text-text-main mb-6">Prêmios Disponíveis para Resgate</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {prizes.map(prize => {
                        const canAfford = selectedCustomer.points >= prize.pointsRequired;
                        const inStock = prize.stock > 0;
                        const canRedeem = canAfford && inStock;
                        return (
                             <div key={prize.id} className={`bg-background/50 border border-border rounded-xl shadow-lg overflow-hidden flex flex-col transition-all duration-300 ${!canRedeem && 'opacity-50'}`}>
                                <img className="w-full h-32 object-cover" src={prize.imageUrl || 'https://placehold.co/400x300?text=Sem+Img'} alt={prize.name} />
                                <div className="p-4 flex-grow flex flex-col">
                                    <h4 className="text-base font-semibold text-text-main flex-grow">{prize.name}</h4>
                                    <p className="text-xl font-bold text-yellow-400 mt-2">{prize.pointsRequired.toLocaleString()} pontos</p>
                                    <p className="text-xs text-text-muted mt-1">Estoque: {prize.stock}</p>
                                </div>
                                <button
                                    onClick={() => { setPrizeToRedeem(prize); setRedeemModalOpen(true); }}
                                    disabled={!canRedeem}
                                    className="w-full bg-primary text-background font-bold py-3 px-4 hover:bg-primary-hover transition-colors duration-200 disabled:bg-gray-700 disabled:cursor-not-allowed"
                                >
                                    {inStock ? (canAfford ? 'Resgatar' : 'Pontos Insuficientes') : 'Sem Estoque'}
                                </button>
                            </div>
                        )
                    })}
                </div>
            </div>
        );
    }
    
    const CustomerPanel = () => {
        if (!selectedCustomer) {
            return (
                <div className="text-center py-20 bg-surface/80 backdrop-blur-md border border-border rounded-xl mt-8">
                    <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <h3 className="mt-2 text-lg font-medium text-text-main">Busque por um cliente</h3>
                    <p className="mt-1 text-sm text-text-muted">Use o formulário acima para gerenciar os pontos do cliente.</p>
                </div>
            );
        }

        return (
            <div className="mt-8 bg-surface/80 backdrop-blur-md border border-border rounded-xl shadow-lg">
                <div className="p-6 border-b border-border flex justify-between items-start flex-wrap gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-text-main">{selectedCustomer.name}</h2>
                        <p className="text-sm text-text-muted">{formatCPF(selectedCustomer.cpf || '')} | Cartão: {selectedCustomer.loyaltyCard}</p>
                    </div>
                    <div className="text-right">
                         <p className="text-sm text-text-muted">Saldo de Pontos</p>
                         <p className="text-3xl font-extrabold text-yellow-400">{selectedCustomer.points.toLocaleString()}</p>
                    </div>
                </div>
                
                <div className="border-b border-border">
                    <nav className="flex -mb-px space-x-6 px-6">
                        <button onClick={() => setActiveTab('pontuar')} className={tabButtonClasses('pontuar')}>Pontuar Manualmente</button>
                        <button onClick={() => setActiveTab('extrato')} className={tabButtonClasses('extrato')}>Extrato</button>
                        <button onClick={() => setActiveTab('resgatar')} className={tabButtonClasses('resgatar')}>Resgatar Prêmios</button>
                    </nav>
                </div>

                <div className="p-8">
                    {activeTab === 'pontuar' && renderPontuarTab()}
                    {activeTab === 'extrato' && renderExtratoTab()}
                    {activeTab === 'resgatar' && renderResgatarTab()}
                </div>
            </div>
        );
    }

    return (
         <div>
            <h1 className="text-4xl font-bold text-text-main mb-8">Pontuação e Resgate</h1>
            
            <div className="bg-surface/80 backdrop-blur-md border border-border p-6 rounded-xl shadow-lg">
                <form onSubmit={handleSearch} className="flex flex-col md:flex-row items-center gap-4">
                    <div className="flex-grow w-full md:w-auto">
                        <label htmlFor="searchType" className="sr-only">Tipo de Pesquisa</label>
                        <select 
                            id="searchType" 
                            value={searchType} 
                            onChange={(e) => setSearchType(e.target.value as 'name' | 'cpf' | 'phone' | 'loyaltyCard')} 
                            className="w-full h-full bg-background border border-border rounded-lg focus:border-primary focus:ring-primary py-2 px-3"
                        >
                            <option value="name">Nome</option>
                            <option value="cpf">CPF</option>
                            <option value="phone">Celular</option>
                            <option value="loyaltyCard">N° do Cartão</option>
                        </select>
                    </div>
                    <div className="flex-grow-[3] w-full md:w-auto">
                        <label htmlFor="searchTerm" className="sr-only">Termo de Pesquisa</label>
                         <input 
                            id="searchTerm" 
                            type="text" 
                            placeholder={`Buscar por ${searchType}...`} 
                            value={memoizedSearchTerm} 
                            onChange={handleSearchTermChange} 
                            className={inputStyles.replace('block', '')}
                         />
                    </div>
                    <button 
                        type="submit" 
                        disabled={searchLoading}
                        className="w-full md:w-auto bg-primary hover:bg-primary-hover text-background font-bold py-2 px-6 rounded-lg transition-colors flex-shrink-0 flex justify-center items-center disabled:bg-primary-hover"
                    >
                        {searchLoading ? <Spinner size="sm" /> : 'Buscar'}
                    </button>
                </form>
            </div>

            {searchLoading && <div className="text-center py-20 bg-surface/80 backdrop-blur-md border border-border rounded-xl mt-8"><Spinner size="lg" /></div>}
            {!searchLoading && <CustomerPanel />}
            
            <Modal isOpen={isRedeemModalOpen} onClose={() => setRedeemModalOpen(false)} title="Confirmar Resgate">
                {prizeToRedeem && selectedCustomer && (
                     <div>
                        <p className="text-text-muted mb-2">
                            Você confirma o resgate do prêmio:
                        </p>
                        <p className="text-xl font-bold text-text-main mb-4">{prizeToRedeem.name}</p>
                        <p className="text-text-muted mb-6">
                            Isto irá deduzir <span className="font-bold text-yellow-400">{prizeToRedeem.pointsRequired.toLocaleString()}</span> pontos do saldo de <span className="font-bold text-text-main">{selectedCustomer.name}</span>.
                        </p>
                         <div className="flex justify-end gap-4">
                            <button onClick={() => setRedeemModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                            <button onClick={handleRedeemPrize} disabled={actionLoading} className="bg-primary text-background font-bold py-2 px-4 rounded-lg hover:bg-primary-hover transition-colors w-24 flex justify-center items-center">
                                {actionLoading ? <Spinner size="sm"/> : 'Confirmar'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default PontuationPage;