



import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useDebounce } from '../hooks/useDebounce';
import Spinner from './Spinner';
import { Database } from '../lib/database.types';

type CustomerRow = Database['public']['Tables']['customers']['Row'];
type ProductRow = Database['public']['Tables']['products']['Row'];

interface SearchResult {
    id: string;
    name: string;
    type: 'customer' | 'product';
    path: string;
    category?: string;
}

const GlobalSearch: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const searchRef = useRef<HTMLDivElement>(null);
    const location = useLocation();

    const handleClickOutside = (event: MouseEvent) => {
        if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
            setIsOpen(false);
        }
    };
    
    useEffect(() => {
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);
    
    useEffect(() => {
      // Close results when navigation occurs
      setIsOpen(false);
      setSearchTerm('');
    }, [location.pathname]);

    const performSearch = useCallback(async (search: string) => {
        if (search.trim().length < 2) {
            setResults([]);
            setLoading(false);
            setIsOpen(false);
            return;
        }

        setLoading(true);
        setIsOpen(true);

        const [customerRes, productRes] = await Promise.all([
            supabase.from('customers').select('id, name').ilike('name', `%${search}%`).limit(3),
            supabase.from('products').select('id, name, category').ilike('name', `%${search}%`).neq('name', `[Venda Manual] ${search}`).limit(3)
        ]);
        
        if (customerRes.error || productRes.error) {
            console.error("Global search error:", { customerError: customerRes.error, productError: productRes.error });
            setResults([]);
            setLoading(false);
            return;
        }

        const customerResults: SearchResult[] = (customerRes.data || []).map((c) => ({
            id: c.id,
            name: c.name,
            type: 'customer',
            path: '/customers'
        }));

        const productResults: SearchResult[] = (productRes.data || []).filter((p) => !!p.id).map((p) => ({
            id: p.id,
            name: p.name,
            type: 'product',
            path: '/products',
            category: p.category
        }));

        setResults([...customerResults, ...productResults]);
        setLoading(false);
    }, []);

    useEffect(() => {
        performSearch(debouncedSearchTerm);
    }, [debouncedSearchTerm, performSearch]);

    return (
        <div className="relative mx-4 lg:mx-0" ref={searchRef}>
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-text-muted" viewBox="0 0 24 24" fill="none">
                    <path d="M21 21L15 15M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </span>
            <input
                className="w-32 sm:w-64 bg-surface/80 text-text-main border border-border focus:border-primary focus:ring-primary focus:ring-opacity-50 rounded-lg pl-10 pr-4 py-2"
                type="text"
                placeholder="Buscar clientes, produtos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => { if (results.length > 0) setIsOpen(true); }}
            />
            {isOpen && (
                <div className="absolute mt-2 w-full sm:w-96 bg-surface/95 backdrop-blur-md border border-border rounded-lg shadow-2xl z-50 max-h-80 overflow-y-auto">
                    {loading && <div className="p-4"><Spinner /></div>}
                    {!loading && results.length === 0 && debouncedSearchTerm.length > 1 && (
                        <div className="p-4 text-text-muted">Nenhum resultado encontrado.</div>
                    )}
                    {!loading && results.length > 0 && (
                        <ul>
                            {results.map(result => (
                                <li key={`${result.type}-${result.id}`} className="border-b border-border last:border-b-0">
                                    <Link to={result.path} className="flex items-center gap-4 p-3 hover:bg-white/5 transition-colors">
                                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${result.type === 'customer' ? 'bg-blue-600' : 'bg-green-600'}`}>
                                            {result.type === 'customer' ?
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg> :
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" viewBox="0 0 20 20" fill="currentColor"><path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v2a2 2 0 01-2 2H7a2 2 0 01-2-2V4zM5 12a2 2 0 012-2h6a2 2 0 012 2v2a2 2 0 01-2 2H7a2 2 0 01-2-2v-2z" /></svg>
                                            }
                                        </div>
                                        <div>
                                            <p className="font-semibold text-text-main">{result.name}</p>
                                            <p className="text-xs text-text-muted capitalize">{result.type === 'customer' ? 'Cliente' : result.category}</p>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};

export default GlobalSearch;