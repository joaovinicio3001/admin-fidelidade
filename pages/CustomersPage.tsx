



import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Customer, CustomerHistory } from '../types';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

const emptyCustomer: Omit<Customer, 'id' | 'createdAt' | 'history' | 'points'> = { name: '', cpf: '', phone: '', email: '', loyaltyCard: '' };

type CustomerRow = Database['public']['Tables']['customers']['Row'];
type CustomerHistoryRow = Database['public']['Tables']['customer_history']['Row'];
type CustomerUpdate = Database['public']['Tables']['customers']['Update'];
type CustomerInsert = Database['public']['Tables']['customers']['Insert'];

// Utils
const validateCPF = (cpf: string): boolean => {
    cpf = cpf.replace(/[^\d]+/g, '');
    if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
    let sum = 0;
    let remainder;
    for (let i = 1; i <= 9; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (11 - i);
    remainder = (sum * 10) % 11;
    if ((remainder === 10) || (remainder === 11)) remainder = 0;
    if (remainder !== parseInt(cpf.substring(9, 10))) return false;
    sum = 0;
    for (let i = 1; i <= 10; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (12 - i);
    remainder = (sum * 10) % 11;
    if ((remainder === 10) || (remainder === 11)) remainder = 0;
    if (remainder !== parseInt(cpf.substring(10, 11))) return false;
    return true;
};

const formatCPF = (value: string): string => {
    return value.replace(/\D/g, '').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})/, '$1-$2').substring(0, 14);
};

const formatPhone = (value: string): string => {
    return value.replace(/\D/g, '').replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2').substring(0, 15);
};


const CustomersPage: React.FC = () => {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [isModalOpen, setModalOpen] = useState(false);
    const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<Partial<Customer> & { history?: CustomerHistory[] } | null>(null);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [modalTab, setModalTab] = useState<'data' | 'history'>('data');
    const [searchTerm, setSearchTerm] = useState('');
    const [searchType, setSearchType] = useState<'name' | 'cpf' | 'phone' | 'loyalty_card'>('name');
    const [errors, setErrors] = useState<{ [key: string]: string }>({});
    const notifier = useNotifier();

    const inputStyles = "block w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";

    const fetchCustomers = useCallback(async (currentSearchTerm: string, currentSearchType: typeof searchType) => {
        setLoading(true);
        let query = supabase.from('customers').select('id, created_at, name, cpf, phone, email, loyalty_card, points');

        if (currentSearchTerm) {
            switch (currentSearchType) {
                case 'cpf':
                case 'phone': {
                    const strippedSearch = currentSearchTerm.replace(/\D/g, '');
                    if (strippedSearch) {
                        query = query.eq(currentSearchType, strippedSearch);
                    } else {
                        setCustomers([]);
                        setLoading(false);
                        return;
                    }
                    break;
                }
                case 'loyalty_card':
                    query = query.eq(currentSearchType, currentSearchTerm);
                    break;
                case 'name':
                    query = query.ilike(currentSearchType, `%${currentSearchTerm}%`);
                    break;
            }
        }
        
        const { data, error } = await query.order('name', { ascending: true });

        if (error) {
            console.error('Error fetching customers:', error);
            notifier.error('Erro ao carregar clientes.');
            setCustomers([]);
        } else {
            setCustomers((data || []).map((c) => ({
                id: c.id,
                createdAt: c.created_at,
                name: c.name,
                cpf: c.cpf || '',
                phone: c.phone || '',
                email: c.email || '',
                loyaltyCard: c.loyalty_card || '',
                points: c.points,
            })));
        }
        setLoading(false);
    }, [notifier]);

    // Debounce search
    useEffect(() => {
        const timerId = setTimeout(() => {
            fetchCustomers(searchTerm, searchType);
        }, 500); // Debounce delay

        return () => {
            clearTimeout(timerId);
        };
    }, [searchTerm, searchType, fetchCustomers]);

    const openModal = async (customer: Customer | null = null) => {
        if (customer) {
            const { data: historyData, error } = await supabase
                .from('customer_history')
                .select('created_at, type, points, description')
                .eq('customer_id', customer.id)
                .order('created_at', { ascending: false });
            
            const history = (historyData || []).map((h) => ({ date: new Date(h.created_at).toLocaleDateString('pt-BR'), type: h.type, points: h.points, description: h.description }));
            setSelectedCustomer({ ...customer, history });
        } else {
            setSelectedCustomer({ ...emptyCustomer, points: 0 });
        }
        setErrors({});
        setModalTab('data');
        setModalOpen(true);
    };

    const openDeleteModal = (customer: Customer) => {
        setCustomerToDelete(customer);
        setDeleteModalOpen(true);
    }

    const handleSave = async () => {
        if (!selectedCustomer) return;

        const newErrors: { [key: string]: string } = {};
        if (!selectedCustomer?.name) newErrors.name = "Nome é obrigatório.";
        if (!selectedCustomer?.cpf) {
            newErrors.cpf = "CPF é obrigatório.";
        } else if (!validateCPF(selectedCustomer.cpf)) {
            newErrors.cpf = "CPF inválido.";
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setErrors({});
        setActionLoading(true);

        try {
            let response;
            if (selectedCustomer?.id) { // Edit
                const customerData: CustomerUpdate = {
                    name: selectedCustomer.name,
                    cpf: selectedCustomer.cpf?.replace(/\D/g, ''),
                    phone: selectedCustomer.phone?.replace(/\D/g, ''),
                    email: selectedCustomer.email,
                    loyalty_card: selectedCustomer.loyaltyCard,
                };
                response = await supabase.from('customers').update(customerData).eq('id', selectedCustomer.id);
            } else { // Add
                const customerData: CustomerInsert = {
                    name: selectedCustomer.name!,
                    cpf: selectedCustomer.cpf?.replace(/\D/g, ''),
                    phone: selectedCustomer.phone?.replace(/\D/g, ''),
                    email: selectedCustomer.email,
                    loyalty_card: selectedCustomer.loyaltyCard,
                    points: 0
                };
                response = await supabase.from('customers').insert([customerData]);
            }

            if (response.error) throw response.error;
            
            notifier.success(`Cliente ${selectedCustomer.id ? 'atualizado' : 'adicionado'} com sucesso!`);
            await fetchCustomers(searchTerm, searchType);
            setModalOpen(false);
        } catch (error: any) {
            notifier.error(parseSupabaseError(error));
        } finally {
            setActionLoading(false);
        }
    };
    
    const handleDelete = async () => {
        if (customerToDelete) {
            setActionLoading(true);
            try {
                const { error } = await supabase.from('customers').delete().eq('id', customerToDelete.id);
                if (error) throw error;
                notifier.success(`Cliente ${customerToDelete.name} excluído com sucesso.`);
                await fetchCustomers(searchTerm, searchType);
            } catch (error: any)
            {
                notifier.error(parseSupabaseError(error));
            } finally {
                setDeleteModalOpen(false);
                setCustomerToDelete(null);
                setActionLoading(false);
            }
        }
    }
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        let formattedValue = value;
        if (name === 'cpf') formattedValue = formatCPF(value);
        if (name === 'phone') formattedValue = formatPhone(value);

        setSelectedCustomer(prev => prev ? ({ ...prev, [name]: formattedValue }) : null);
    };
    
    const handleSearchTermChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value;
        setSearchTerm(value);
    };
    
    const displaySearchTerm = useMemo(() => {
         if (searchType === 'cpf') return formatCPF(searchTerm);
         if (searchType === 'phone') return formatPhone(searchTerm);
         return searchTerm;
    }, [searchTerm, searchType]);


    return (
        <div>
            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
                <h1 className="text-4xl font-bold text-text-main">Clientes</h1>
                <div className="flex items-center gap-2 w-full md:w-auto">
                    <select value={searchType} onChange={(e) => setSearchType(e.target.value as any)} className="bg-surface border border-border rounded-lg focus:border-primary focus:ring-primary py-2 px-3">
                        <option value="name">Nome</option>
                        <option value="cpf">CPF</option>
                        <option value="phone">Celular</option>
                        <option value="loyalty_card">Cartão</option>
                    </select>
                    <input type="text" placeholder="Buscar..." value={displaySearchTerm} onChange={handleSearchTermChange} className="w-full bg-surface border border-border rounded-lg focus:border-primary focus:ring-primary py-2 px-3" />
                </div>
                <button onClick={() => openModal()} className="bg-primary hover:bg-primary-hover text-background font-bold py-2 px-4 rounded-lg transition-colors w-full md:w-auto flex-shrink-0">
                    Adicionar Cliente
                </button>
            </div>

            {loading ? <div className="flex justify-center items-center h-64"><Spinner size="lg"/></div> : (
                <div className="bg-surface/80 backdrop-blur-md border border-border shadow-lg rounded-xl overflow-x-auto">
                    <table className="min-w-full">
                        <thead className="border-b border-border">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Nome</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Contato</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Pontos</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {customers.map(customer => (
                                <tr key={customer.id} className="hover:bg-white/5 transition-colors duration-200">
                                    <td className="px-6 py-4 border-b border-border text-sm">
                                        <p className="text-text-main font-medium whitespace-nowrap">{customer.name}</p>
                                        <p className="text-text-muted whitespace-nowrap">{customer.loyaltyCard}</p>
                                    </td>
                                    <td className="px-6 py-4 border-b border-border text-sm">
                                        <p className="text-text-main whitespace-nowrap">{formatCPF(customer.cpf || '')}</p>
                                        <p className="text-text-muted whitespace-nowrap">{formatPhone(customer.phone || '')}</p>
                                    </td>
                                    <td className="px-6 py-4 border-b border-border text-sm">
                                        <p className="text-primary font-bold whitespace-nowrap">{customer.points}</p>
                                    </td>
                                    <td className="px-6 py-4 border-b border-border text-sm">
                                        <div className="flex items-center gap-4">
                                            <button onClick={() => openModal(customer)} title="Editar" className="text-blue-400 hover:text-blue-300 transition-colors">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                            </button>
                                            <button onClick={() => openDeleteModal(customer)} title="Excluir" className="text-red-500 hover:text-red-400 transition-colors">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                             {customers.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={4} className="text-center py-10 text-text-muted">
                                        Nenhum cliente encontrado.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title={selectedCustomer?.id ? 'Editar Cliente' : 'Adicionar Cliente'}>
                {selectedCustomer && (
                    <div>
                        <div className="border-b border-border mb-6">
                            <nav className="flex -mb-px space-x-6">
                                <button onClick={() => setModalTab('data')} className={`py-3 px-1 font-semibold text-sm border-b-2 ${modalTab === 'data' ? 'border-primary text-primary' : 'border-transparent text-text-muted hover:text-text-main'}`}>Dados Cadastrais</button>
                                {selectedCustomer.id && <button onClick={() => setModalTab('history')} className={`py-3 px-1 font-semibold text-sm border-b-2 ${modalTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-text-muted hover:text-text-main'}`}>Extrato de Pontos</button>}
                            </nav>
                        </div>

                        {modalTab === 'data' ? (
                             <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">Nome Completo</label>
                                    <input type="text" name="name" value={selectedCustomer.name || ''} onChange={handleInputChange} className={inputStyles}/>
                                    {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name}</p>}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">CPF</label>
                                    <input type="text" name="cpf" value={selectedCustomer.cpf || ''} onChange={handleInputChange} className={inputStyles}/>
                                    {errors.cpf && <p className="text-red-400 text-xs mt-1">{errors.cpf}</p>}
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">Celular</label>
                                    <input type="tel" name="phone" value={selectedCustomer.phone || ''} onChange={handleInputChange} className={inputStyles}/>
                                </div>
                                 <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">E-mail</label>
                                    <input type="email" name="email" value={selectedCustomer.email || ''} onChange={handleInputChange} className={inputStyles}/>
                                </div>
                                 <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">Cartão Fidelidade</label>
                                    <input type="text" name="loyaltyCard" value={selectedCustomer.loyaltyCard || ''} onChange={handleInputChange} className={inputStyles}/>
                                </div>
                                <div className="flex justify-end gap-4 pt-6">
                                    <button onClick={() => setModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                                    <button onClick={handleSave} disabled={actionLoading} className="bg-primary text-background font-bold py-2 px-4 rounded-lg hover:bg-primary-hover transition-colors flex justify-center items-center w-24">
                                        {actionLoading ? <Spinner size="sm" /> : 'Salvar'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div>
                                <h4 className="font-bold text-lg mb-4">Pontos Atuais: {selectedCustomer.points}</h4>
                                <ul className="list-disc list-inside max-h-60 overflow-y-auto space-y-2 pr-2">
                                    {selectedCustomer.history?.map((h, i) => (
                                        <li key={i} className={`p-3 rounded-lg ${h.type === 'earned' ? 'bg-green-500/10 text-green-300' : 'bg-red-500/10 text-red-300'}`}>
                                            {h.date}: <span className="font-bold">{h.type === 'earned' ? '+' : '-'}{h.points}</span> pontos ({h.description})
                                        </li>
                                    ))}
                                    {selectedCustomer.history?.length === 0 && <p className="text-text-muted">Nenhum histórico para exibir.</p>}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </Modal>
            
            <Modal isOpen={isDeleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Confirmar Exclusão">
                {customerToDelete && (
                    <div>
                        <p className="text-text-muted mb-8">
                            Você tem certeza que deseja excluir o cliente <span className="font-bold text-text-main">{customerToDelete.name}</span>? Esta ação não pode ser desfeita.
                        </p>
                         <div className="flex justify-end gap-4">
                            <button onClick={() => setDeleteModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                            <button onClick={handleDelete} disabled={actionLoading} className="bg-red-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors flex justify-center items-center w-24">
                                {actionLoading ? <Spinner size="sm" /> : 'Excluir'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default CustomersPage;