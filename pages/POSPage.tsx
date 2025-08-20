



import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Product, CartItem, Customer, PaymentMethod } from '../types';
import ProductCard from '../components/ProductCard';
import Modal from '../components/Modal';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

type ProductRow = Database['public']['Tables']['products']['Row'];
type CustomerRow = Database['public']['Tables']['customers']['Row'];
type ProductInsert = Database['public']['Tables']['products']['Insert'];

const POSPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isCheckoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [actionLoading, setActionLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const [isManualSaleModalOpen, setManualSaleModalOpen] = useState(false);
  const [manualSale, setManualSale] = useState({ description: '', category: '', price: '' });
  const [manualSaleLoading, setManualSaleLoading] = useState(false);
  const notifier = useNotifier();
  
  const inputStyles = "w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";

  const fetchProducts = useCallback(async () => {
        setLoading(true);
        const { data, error } = await supabase.from('products').select('id, created_at, name, price, category, image_url, stock').order('name');
        if(error) {
            notifier.error('Erro ao carregar produtos.');
            console.error(error);
            setLoading(false);
            return;
        }
        
        setProducts(((data as ProductRow[]) || []).map((p: ProductRow) => ({
            id: p.id,
            createdAt: p.created_at,
            name: p.name,
            price: p.price,
            category: p.category,
            imageUrl: p.image_url || '',
            stock: p.stock,
        })));
        setLoading(false);
  }, [notifier]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const addToCart = useCallback((product: Product) => {
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.id === product.id);
      if (existingItem) {
        return prevCart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prevCart, { ...product, quantity: 1 }];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      setCart((prevCart) => prevCart.filter((item) => item.id !== productId));
    } else {
      setCart((prevCart) =>
        prevCart.map((item) =>
          item.id === productId ? { ...item, quantity: newQuantity } : item
        )
      );
    }
  }, []);

  const total = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  const pointsGenerated = useMemo(() => Math.floor(total), [total]);

  const handleCustomerSearch = async () => {
    setSearchLoading(true);
    const searchTerm = customerSearch.trim();
    if (!searchTerm) {
        setSelectedCustomer(null);
        setSearchLoading(false);
        return;
    }

    const strippedSearch = searchTerm.replace(/\D/g, '');

    const orConditions = [
        `name.ilike.%${searchTerm}%`,
    ];
    if (strippedSearch) {
        orConditions.push(`cpf.eq.${strippedSearch}`);
        orConditions.push(`phone.eq.${strippedSearch}`);
    }
    orConditions.push(`loyalty_card.eq.${searchTerm}`);

    const { data, error } = await supabase
        .from('customers')
        .select('id, created_at, name, cpf, phone, email, loyalty_card, points')
        .or(orConditions.join(','))
        .limit(10);

    if (error) {
        console.error('Customer search error:', error);
        notifier.error('Erro ao buscar cliente.');
        setSelectedCustomer(null);
        setSearchLoading(false);
        return;
    } 

    if (!data || data.length === 0) {
        notifier.info('Cliente não encontrado!');
        setSelectedCustomer(null);
    } else if (data.length > 1) {
        notifier.info('Múltiplos clientes encontrados. Por favor, seja mais específico (use CPF ou Cartão).');
        setSelectedCustomer(null);
    } else {
        const customerData = data[0];
        setSelectedCustomer({
            id: customerData.id,
            createdAt: customerData.created_at,
            name: customerData.name,
            cpf: customerData.cpf || '',
            phone: customerData.phone || '',
            email: customerData.email || '',
            loyaltyCard: customerData.loyalty_card || '',
            points: customerData.points,
        });
    }
    setSearchLoading(false);
  };

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      notifier.error("O carrinho está vazio!");
      return;
    }
    setActionLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        throw new Error('Usuário não autenticado.');
      }

      const cartForRpc = cart.map(item => ({ product_id: item.id, quantity: item.quantity }));

      const { error: rpcError } = await supabase.rpc('complete_sale', {
        p_attendant_id: user.id,
        p_customer_id: selectedCustomer?.id || null,
        p_payment_method: paymentMethod,
        p_cart_items: cartForRpc
      });

      if (rpcError) throw rpcError;

      notifier.success(`Venda finalizada com sucesso! Total: R$ ${total.toFixed(2)}.`);
      await fetchProducts();

      setCart([]);
      setSelectedCustomer(null);
      setCustomerSearch('');
      setCheckoutModalOpen(false);
    } catch (error: any) {
      notifier.error(`Erro ao finalizar a venda: ${parseSupabaseError(error)}`);
      console.error('Sale Error:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddManualSale = async () => {
    const price = parseFloat(manualSale.price);
    if (!manualSale.description || !manualSale.category || isNaN(price) || price <= 0) {
      notifier.error("Por favor, preencha todos os campos com valores válidos.");
      return;
    }
    setManualSaleLoading(true);

    try {
      const productToInsert: ProductInsert = {
        name: `[Venda Manual] ${manualSale.description}`,
        category: manualSale.category,
        price: price,
        stock: 99999,
        image_url: 'https://placehold.co/100x100/1f2937/ffffff?text=Manual'
      };

      const { data, error } = await supabase
        .from('products')
        .insert(productToInsert)
        .select()
        .single();

      if (error) throw error;

      if (data) {
        const newProductData = data;
        const newProduct: Product = {
          id: newProductData.id,
          createdAt: newProductData.created_at,
          name: newProductData.name,
          price: newProductData.price,
          category: newProductData.category,
          imageUrl: newProductData.image_url || '',
          stock: newProductData.stock,
        };
        addToCart(newProduct);
        notifier.success("Venda manual adicionada ao carrinho.");
        setManualSaleModalOpen(false);
        setManualSale({ description: '', category: '', price: '' });
      }
    } catch (error: any) {
      notifier.error(`Erro ao criar venda manual: ${parseSupabaseError(error)}`);
      console.error(error);
    } finally {
      setManualSaleLoading(false);
    }
  };

  if(loading) {
    return <div className="flex justify-center items-center h-full"><Spinner size="lg" /></div>
  }

  const visibleProducts = products.filter(p => !p.name.startsWith('[Venda Manual]'));

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-full">
      {/* Product Grid */}
      <div className="w-full lg:w-2/3">
        <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-bold text-text-main">Ponto de Venda</h1>
            <button
                onClick={() => setManualSaleModalOpen(true)}
                className="bg-brand hover:bg-opacity-80 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center gap-2"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
                Venda Manual
            </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
          ))}
        </div>
      </div>

      {/* Cart and Checkout */}
      <div className="w-full lg:w-1/3 bg-surface/80 backdrop-blur-md border border-border p-6 rounded-xl shadow-lg flex flex-col">
        <h2 className="text-2xl font-bold text-text-main border-b border-border pb-4 mb-4">Carrinho</h2>
        
        {/* Customer Search */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-text-muted mb-2">Associar Cliente</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              value={customerSearch}
              onChange={e => setCustomerSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCustomerSearch()}
              placeholder="Nome, CPF, Celular ou Cartão"
              className={inputStyles}
            />
            <button onClick={() => handleCustomerSearch()} disabled={searchLoading} className="bg-primary px-4 rounded-lg text-background hover:bg-primary-hover font-semibold flex justify-center items-center w-16 disabled:bg-primary-hover">
              {searchLoading ? <Spinner size="sm" /> : 'OK'}
            </button>
          </div>
          {selectedCustomer && (
            <div className="mt-2 p-3 bg-blue-900/30 border border-blue-500/50 rounded-lg text-sm">
                <p className="font-bold text-text-main">{selectedCustomer.name}</p>
                <p className="text-text-muted">Pontos Atuais: {selectedCustomer.points}</p>
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="flex-grow overflow-y-auto pr-2">
          {cart.length === 0 ? (
            <p className="text-text-muted text-center mt-8">O carrinho está vazio.</p>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-semibold text-text-main">{item.name}</p>
                  <p className="text-sm text-text-muted">R$ {item.price.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <input 
                    type="number"
                    value={item.quantity}
                    onChange={e => updateQuantity(item.id, parseInt(e.target.value, 10))}
                    className="w-16 text-center bg-background text-text-main border border-border rounded-lg py-1"
                    disabled={item.name.startsWith('[Venda Manual]')}
                  />
                  <p className="font-bold w-24 text-right">R$ {(item.price * item.quantity).toFixed(2)}</p>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Summary */}
        <div className="border-t border-border pt-4 mt-4">
            <div className="flex justify-between text-lg mb-2">
                <span className="text-text-muted">Subtotal</span>
                <span className="text-text-main font-bold">R$ {total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-lg text-green-400">
                <span className="text-text-muted">Pontos a Gerar</span>
                <span className="font-bold">{pointsGenerated}</span>
            </div>
             <button
                onClick={() => setCheckoutModalOpen(true)}
                disabled={cart.length === 0 || actionLoading}
                className="w-full mt-6 bg-green-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-green-700 transition-colors duration-200 disabled:bg-gray-600 disabled:cursor-not-allowed flex justify-center items-center"
            >
                {actionLoading ? <Spinner size="sm" /> : "Finalizar Venda"}
            </button>
        </div>
      </div>
      
      {/* Checkout Modal */}
      <Modal isOpen={isCheckoutModalOpen} onClose={() => setCheckoutModalOpen(false)} title="Confirmar Venda">
        <div>
            <h4 className="text-xl font-bold mb-4">Total a Pagar: R$ {total.toFixed(2)}</h4>
            <div className="mb-6">
                <label className="block text-sm font-medium text-text-muted mb-2">Forma de Pagamento</label>
                <select 
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                    className={inputStyles}
                >
                    <option value="card">Cartão</option>
                    <option value="cash">Dinheiro</option>
                    <option value="pix">PIX</option>
                </select>
            </div>
            {selectedCustomer && <p className="mb-6 text-green-400">{pointsGenerated} pontos serão adicionados para {selectedCustomer.name}.</p>}
            <div className="flex justify-end gap-4">
                <button onClick={() => setCheckoutModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                <button onClick={handleCompleteSale} disabled={actionLoading} className="bg-green-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-green-700 transition-colors flex justify-center items-center disabled:bg-green-700 disabled:cursor-not-allowed">
                    {actionLoading ? <Spinner size="sm" /> : "Confirmar"}
                </button>
            </div>
        </div>
      </Modal>

      {/* Manual Sale Modal */}
      <Modal isOpen={isManualSaleModalOpen} onClose={() => setManualSaleModalOpen(false)} title="Adicionar Venda Manual">
        <div className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-text-muted mb-1">Descrição</label>
                <input
                    type="text"
                    value={manualSale.description}
                    onChange={e => setManualSale(s => ({ ...s, description: e.target.value }))}
                    placeholder="Ex: 2x Coca-Cola, Serviço de Entrega"
                    className={inputStyles}
                />
            </div>
            <div>
                <label className="block text-sm font-medium text-text-muted mb-1">Categoria</label>
                <input
                    type="text"
                    value={manualSale.category}
                    onChange={e => setManualSale(s => ({ ...s, category: e.target.value }))}
                    placeholder="Ex: Bebidas, Serviços"
                    className={inputStyles}
                />
            </div>
            <div>
                <label className="block text-sm font-medium text-text-muted mb-1">Valor Total (R$)</label>
                <input
                    type="number"
                    value={manualSale.price}
                    onChange={e => setManualSale(s => ({ ...s, price: e.target.value }))}
                    placeholder="Ex: 15.50"
                    className={inputStyles}
                    step="0.01"
                />
            </div>
            <div className="flex justify-end gap-4 pt-4">
                <button onClick={() => setManualSaleModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                <button onClick={handleAddManualSale} disabled={manualSaleLoading} className="bg-primary text-background font-bold py-2 px-4 rounded-lg hover:bg-primary-hover transition-colors flex justify-center items-center w-48 disabled:bg-primary-hover">
                    {manualSaleLoading ? <Spinner size="sm" /> : 'Adicionar ao Carrinho'}
                </button>
            </div>
        </div>
      </Modal>

    </div>
  );
};

export default POSPage;