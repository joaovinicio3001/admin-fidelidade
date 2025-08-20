



import React, { useState, useEffect, useCallback } from 'react';
import { Prize } from '../types';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

const emptyPrize: Omit<Prize, 'id' | 'createdAt'> = { name: '', pointsRequired: 0, stock: 0, imageUrl: '' };

type PrizeRow = Database['public']['Tables']['prizes']['Row'];
type PrizeUpdate = Database['public']['Tables']['prizes']['Update'];
type PrizeInsert = Database['public']['Tables']['prizes']['Insert'];

const PrizesPage: React.FC = () => {
    const [prizes, setPrizes] = useState<Prize[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setModalOpen] = useState(false);
    const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedPrize, setSelectedPrize] = useState<Partial<Prize> | null>(null);
    const [prizeToDelete, setPrizeToDelete] = useState<Prize | null>(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const notifier = useNotifier();

    const inputStyles = "block w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";


    const fetchPrizes = useCallback(async () => {
        setLoading(true);
        const { data, error } = await supabase.from('prizes').select('id, created_at, name, points_required, stock, image_url').order('points_required');
        if (error) {
            console.error('Error fetching prizes:', error);
            notifier.error('Erro ao carregar prêmios.');
            setLoading(false);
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
        setLoading(false);
    }, [notifier]);

    useEffect(() => {
        fetchPrizes();
    }, [fetchPrizes]);

    const openModal = (prize: Prize | null = null) => {
        setSelectedPrize(prize ? { ...prize } : { ...emptyPrize });
        setSelectedFile(null);
        setModalOpen(true);
    };

    const openDeleteModal = (prize: Prize) => {
        setPrizeToDelete(prize);
        setDeleteModalOpen(true);
    };

    const handleSave = async () => {
        if (!selectedPrize || !selectedPrize.name || selectedPrize.pointsRequired === undefined) {
            notifier.error('Por favor, preencha todos os campos obrigatórios.');
            return;
        }
        setActionLoading(true);
    
        try {
            let imageUrl = selectedPrize.imageUrl || '';
    
            if (selectedFile) {
                const fileExt = selectedFile.name.split('.').pop();
                const fileName = `${Date.now()}.${fileExt}`;
                const filePath = `${fileName}`;
    
                const { error: uploadError } = await supabase.storage
                    .from('imagenspremios')
                    .upload(filePath, selectedFile);
    
                if (uploadError) throw uploadError;
    
                const { data: { publicUrl } } = supabase.storage
                    .from('imagenspremios')
                    .getPublicUrl(filePath);
    
                imageUrl = publicUrl;
            }
    
            let response;
            if (selectedPrize.id) { // Edit
                const prizeData: PrizeUpdate = {
                    name: selectedPrize.name,
                    points_required: selectedPrize.pointsRequired,
                    stock: selectedPrize.stock,
                    image_url: imageUrl,
                };
                response = await supabase.from('prizes').update(prizeData).eq('id', selectedPrize.id);
            } else { // Add
                const prizeData: PrizeInsert = {
                    name: selectedPrize.name,
                    points_required: selectedPrize.pointsRequired || 0,
                    stock: selectedPrize.stock || 0,
                    image_url: imageUrl,
                };
                response = await supabase.from('prizes').insert([prizeData]);
            }
            if (response.error) throw response.error;
            
            notifier.success(`Prêmio ${selectedPrize.id ? 'atualizado' : 'adicionado'} com sucesso!`);
            await fetchPrizes();
            setModalOpen(false);
            setSelectedFile(null);
        } catch (error: any) {
            notifier.error(`Erro ao salvar prêmio: ${parseSupabaseError(error)}`);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        if (prizeToDelete) {
            setActionLoading(true);
            try {
                const { error } = await supabase.from('prizes').delete().eq('id', prizeToDelete.id);
                if (error) throw error;
                notifier.success(`Prêmio ${prizeToDelete.name} excluído com sucesso.`);
                await fetchPrizes();
            } catch (error: any) {
                notifier.error(`Erro ao excluir prêmio: ${parseSupabaseError(error)}`);
            } finally {
                setDeleteModalOpen(false);
                setPrizeToDelete(null);
                setActionLoading(false);
            }
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const parsedValue = name === 'pointsRequired' || name === 'stock' ? parseInt(value, 10) : value;
        setSelectedPrize(prev => prev ? ({ ...prev, [name]: parsedValue }) : null);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    }

    return (
        <div>
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-4xl font-bold text-text-main">Prêmios & Estoque</h1>
                <button onClick={() => openModal()} className="bg-primary hover:bg-primary-hover text-background font-bold py-2 px-4 rounded-lg transition-colors">
                    Adicionar Prêmio
                </button>
            </div>
            
            {loading ? <div className="flex justify-center items-center h-64"><Spinner size="lg" /></div> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {prizes.map(prize => (
                        <div key={prize.id} className="bg-surface/80 border border-border backdrop-blur-md rounded-xl shadow-lg overflow-hidden flex flex-col transition-all duration-300 hover:shadow-primary/10 hover:shadow-2xl hover:-translate-y-1 hover:border-primary/30">
                            <img className="w-full h-40 object-cover" src={prize.imageUrl || 'https://placehold.co/400x300?text=Sem+Imagem'} alt={prize.name} />
                            <div className="p-4 flex-grow flex flex-col">
                                <h4 className="text-lg font-semibold text-text-main flex-grow">{prize.name}</h4>
                                <p className="text-2xl font-bold text-yellow-400 mt-2">{prize.pointsRequired.toLocaleString()} pontos</p>
                                <div className="mt-4 flex justify-between items-center">
                                    <span className="text-sm font-medium text-text-muted">Estoque:</span>
                                    <span className={`font-bold px-2 py-0.5 rounded-full text-sm ${prize.stock < 10 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                        {prize.stock}
                                    </span>
                                </div>
                            </div>
                            <div className="p-3 bg-background/50 flex justify-end gap-4">
                                <button onClick={() => openModal(prize)} title="Editar" className="text-blue-400 hover:text-blue-300 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                </button>
                                <button onClick={() => openDeleteModal(prize)} title="Excluir" className="text-red-500 hover:text-red-400 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title={selectedPrize?.id ? 'Editar Prêmio' : 'Adicionar Novo Prêmio'}>
                 {selectedPrize && (
                     <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-4">
                         <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Nome do Prêmio</label>
                            <input type="text" name="name" value={selectedPrize.name || ''} onChange={handleInputChange} className={inputStyles} required />
                         </div>
                         <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Pontos Necessários</label>
                            <input type="number" name="pointsRequired" value={selectedPrize.pointsRequired || 0} onChange={handleInputChange} className={inputStyles} required min="0" />
                         </div>
                         <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Estoque</label>
                            <input type="number" name="stock" value={selectedPrize.stock || 0} onChange={handleInputChange} className={inputStyles} required min="0" />
                         </div>
                         <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Imagem do Prêmio</label>
                            <div className="mt-2 flex items-center gap-4">
                                <img
                                    src={selectedFile ? URL.createObjectURL(selectedFile) : selectedPrize.imageUrl || 'https://placehold.co/400x300?text=Sem+Imagem'}
                                    alt="Preview"
                                    className="w-24 h-24 rounded-lg object-cover bg-background"
                                />
                                <input
                                    type="file"
                                    id="imageUpload"
                                    name="imageUpload"
                                    accept="image/png, image/jpeg"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                                <label
                                    htmlFor="imageUpload"
                                    className="cursor-pointer bg-white/10 text-text-main font-semibold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors"
                                >
                                    {actionLoading ? "Enviando..." : "Trocar Imagem"}
                                </label>
                            </div>
                        </div>

                         <div className="flex justify-end gap-4 pt-6">
                            <button type="button" onClick={() => setModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                            <button type="submit" disabled={actionLoading} className="bg-primary text-background font-bold py-2 px-4 rounded-lg hover:bg-primary-hover transition-colors w-24 flex justify-center items-center">
                                {actionLoading ? <Spinner size="sm"/> : 'Salvar'}
                            </button>
                        </div>
                    </form>
                 )}
            </Modal>
            
            <Modal isOpen={isDeleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Confirmar Exclusão">
                {prizeToDelete && (
                    <div>
                        <p className="text-text-muted mb-8">
                            Você tem certeza que deseja excluir o prêmio <span className="font-bold text-text-main">{prizeToDelete.name}</span>?
                        </p>
                         <div className="flex justify-end gap-4">
                            <button onClick={() => setDeleteModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                            <button onClick={handleDelete} disabled={actionLoading} className="bg-red-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition-colors w-24 flex justify-center items-center">
                                {actionLoading ? <Spinner size="sm"/> : 'Excluir'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default PrizesPage;