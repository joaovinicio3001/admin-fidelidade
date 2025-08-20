



import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Product } from '../types';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

const emptyProduct: Omit<Product, 'id' | 'createdAt'> = { name: '', price: 0, category: '', imageUrl: '', stock: 0 };

type ProductRow = Database['public']['Tables']['products']['Row'];
type ProductUpdate = Database['public']['Tables']['products']['Update'];
type ProductInsert = Database['public']['Tables']['products']['Insert'];


const ProductsPage: React.FC = () => {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [isModalOpen, setModalOpen] = useState(false);
    const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Partial<Product> | null>(null);
    const [productToDelete, setProductToDelete] = useState<Product | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const notifier = useNotifier();
    

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        const { data, error } = await supabase.from('products').select('id, created_at, name, price, category, image_url, stock').order('name');
        if (error) {
            console.error('Error fetching products:', error);
            notifier.error('Erro ao carregar produtos.');
            setLoading(false);
            return;
        }
        setProducts((data || []).map((p) => ({
            id: p.id,
            createdAt: p.created_at,
            name: p.name,
            price: p.price,
            category: p.category,
            imageUrl: p.image_url || '',
            stock: p.stock
        })));
        setLoading(false);
    }, [notifier]);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const openModal = (product: Product | null = null) => {
        setSelectedProduct(product ? { ...product } : { ...emptyProduct });
        setSelectedFile(null);
        setModalOpen(true);
    };

    const openDeleteModal = (product: Product) => {
        setProductToDelete(product);
        setDeleteModalOpen(true);
    };

    const handleSave = async () => {
        if (!selectedProduct || !selectedProduct.name || !selectedProduct.category) {
            notifier.error('Nome e Categoria são obrigatórios.');
            return;
        }
        setActionLoading(true);
    
        try {
            let imageUrl = selectedProduct.imageUrl || '';
    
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
            if (selectedProduct.id) { // Edit
                const productData: ProductUpdate = {
                    name: selectedProduct.name,
                    price: selectedProduct.price || 0,
                    category: selectedProduct.category,
                    stock: selectedProduct.stock || 0,
                    image_url: imageUrl,
                };
                response = await supabase.from('products').update(productData).eq('id', selectedProduct.id);
            } else { // Add
                const productData: ProductInsert = {
                    name: selectedProduct.name,
                    price: selectedProduct.price || 0,
                    category: selectedProduct.category,
                    stock: selectedProduct.stock || 0,
                    image_url: imageUrl,
                };
                response = await supabase.from('products').insert([productData]);
            }
            if (response.error) throw response.error;
            
            notifier.success(`Produto ${selectedProduct.id ? 'atualizado' : 'adicionado'} com sucesso!`);
            await fetchProducts();
            setModalOpen(false);
            setSelectedFile(null);
        } catch (error: any) {
            notifier.error(`Erro ao salvar produto: ${parseSupabaseError(error)}`);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        if (productToDelete) {
            setActionLoading(true);
            try {
                const { error } = await supabase.from('products').delete().eq('id', productToDelete.id);
                if (error) throw error;
                notifier.success(`Produto ${productToDelete.name} excluído com sucesso.`);
                await fetchProducts();
            } catch (error: any) {
                notifier.error(`Erro ao excluir produto: ${parseSupabaseError(error)}`);
            } finally {
                setDeleteModalOpen(false);
                setProductToDelete(null);
                setActionLoading(false);
            }
        }
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const parsedValue = name === 'price' || name === 'stock' ? parseFloat(value) : value;
        setSelectedProduct(prev => prev ? { ...prev, [name]: parsedValue } : null);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };
    
    const inputStyles = "block w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";

    const visibleProducts = useMemo(() => {
        return products.filter(p => !p.name.startsWith('[Venda Manual]'));
    }, [products]);

    if (loading) {
        return <div className="flex justify-center items-center h-64"><Spinner size="lg" /></div>;
    }

    return (
        <div>
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-4xl font-bold text-text-main">Produtos & Estoque</h1>
                <button onClick={() => openModal()} className="bg-primary hover:bg-primary-hover text-background font-bold py-2 px-4 rounded-lg transition-colors">
                    Adicionar Produto
                </button>
            </div>

            <div className="bg-surface/80 backdrop-blur-md border border-border shadow-lg rounded-xl overflow-x-auto">
                <table className="min-w-full">
                    <thead className="border-b border-border">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Produto</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Categoria</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Preço</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Estoque</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleProducts.map(product => (
                            <tr key={product.id} className="hover:bg-white/5 transition-colors duration-200">
                                <td className="px-6 py-4 border-b border-border text-sm">
                                    <div className="flex items-center">
                                        <div className="flex-shrink-0 w-12 h-12">
                                            <img className="w-full h-full rounded-lg object-cover" src={product.imageUrl || 'https://placehold.co/100x100?text=Sem+Img'} alt={product.name} />
                                        </div>
                                        <div className="ml-4">
                                            <p className="text-text-main font-medium whitespace-nowrap">{product.name}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 border-b border-border text-sm">
                                    <p className="text-text-muted whitespace-nowrap">{product.category}</p>
                                </td>
                                <td className="px-6 py-4 border-b border-border text-sm">
                                    <p className="text-text-main font-medium whitespace-nowrap">R$ {product.price.toFixed(2)}</p>
                                </td>
                                <td className="px-6 py-4 border-b border-border text-sm">
                                    <span className={`px-3 py-1 font-semibold leading-tight rounded-full text-sm ${product.stock < 10 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                        {product.stock}
                                    </span>
                                </td>
                                <td className="px-6 py-4 border-b border-border text-sm">
                                    <div className="flex items-center gap-4">
                                      <button onClick={() => openModal(product)} title="Editar" className="text-blue-400 hover:text-blue-300 transition-colors">
                                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                                      </button>
                                      <button onClick={() => openDeleteModal(product)} title="Excluir" className="text-red-500 hover:text-red-400 transition-colors">
                                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                                      </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                         {visibleProducts.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center py-10 text-text-muted">
                                    Nenhum produto cadastrado.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title={selectedProduct?.id ? 'Editar Produto' : 'Adicionar Produto'}>
                {selectedProduct && (
                    <form onSubmit={(e) => {e.preventDefault(); handleSave()}} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Nome do Produto</label>
                            <input type="text" name="name" value={selectedProduct.name || ''} onChange={handleInputChange} className={inputStyles} required />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Categoria</label>
                            <input type="text" name="category" value={selectedProduct.category || ''} onChange={handleInputChange} className={inputStyles} required />
                        </div>
                        <div className="flex gap-4">
                            <div className="w-1/2">
                                <label className="block text-sm font-medium text-text-muted mb-1">Preço (R$)</label>
                                <input type="number" name="price" value={selectedProduct.price || 0} onChange={handleInputChange} className={inputStyles} step="0.01" min="0" required />
                            </div>
                            <div className="w-1/2">
                                <label className="block text-sm font-medium text-text-muted mb-1">Estoque</label>
                                <input type="number" name="stock" value={selectedProduct.stock || 0} onChange={handleInputChange} className={inputStyles} min="0" required/>
                            </div>
                        </div>
                         <div>
                            <label className="block text-sm font-medium text-text-muted mb-1">Imagem do Produto</label>
                            <div className="mt-2 flex items-center gap-4">
                                <img
                                    src={selectedFile ? URL.createObjectURL(selectedFile) : selectedProduct.imageUrl || 'https://placehold.co/400x300?text=Sem+Imagem'}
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
                         <div className="flex justify-end gap-4 mt-8">
                            <button type="button" onClick={() => setModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                            <button type="submit" disabled={actionLoading} className="bg-primary text-background font-bold py-2 px-4 rounded-lg hover:bg-primary-hover transition-colors w-24 flex justify-center items-center">
                                {actionLoading ? <Spinner size="sm"/> : 'Salvar'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
            
            <Modal isOpen={isDeleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Confirmar Exclusão">
                {productToDelete && (
                     <div>
                        <p className="text-text-muted mb-8">
                            Você tem certeza que deseja excluir o produto <span className="font-bold text-text-main">{productToDelete.name}</span>?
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

export default ProductsPage;