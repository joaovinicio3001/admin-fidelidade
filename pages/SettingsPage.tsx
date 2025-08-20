

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import { Database } from '../lib/database.types';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

interface SettingsData {
  businessName: string;
  businessCnpj: string;
  businessAddress: string;
  cardPrefix: string;
  cardStartRange: number;
  cardEndRange: number;
}

const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<Partial<SettingsData>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const notifier = useNotifier();
  
  type SettingsRow = Database['public']['Tables']['settings']['Row'];
  type SettingsUpsert = Database['public']['Tables']['settings']['Insert'];


  const fetchSettings = useCallback(async () => {
      setLoading(true);
      const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();

      if (error && error.code !== 'PGRST116') { // Ignore 'exact-one row' error if no settings exist
          console.error("Error fetching settings:", error);
          notifier.error("Erro ao carregar configurações.");
      } else if (data) {
          const settingsData = data as unknown as SettingsRow;
          setSettings({
            businessName: settingsData.business_name || '',
            businessCnpj: settingsData.business_cnpj || '',
            businessAddress: settingsData.business_address || '',
            cardPrefix: settingsData.card_prefix || '',
            cardStartRange: settingsData.card_start_range || 0,
            cardEndRange: settingsData.card_end_range || 0,
          });
      }
      setLoading(false);
  }, [notifier]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const parsedValue = ['cardStartRange', 'cardEndRange'].includes(name) ? parseInt(value, 10) : value;
    setSettings(prev => ({ ...prev, [name]: parsedValue }));
  };
  
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
        const settingsData: SettingsUpsert = {
            id: 1,
            business_name: settings.businessName || null,
            business_cnpj: settings.businessCnpj || null,
            business_address: settings.businessAddress || null,
            card_prefix: settings.cardPrefix || null,
            card_start_range: settings.cardStartRange || null,
            card_end_range: settings.cardEndRange || null,
        };

        const { error } = await supabase.from('settings').upsert(settingsData as any, { onConflict: 'id' });

        if (error) throw error;

        notifier.success("Configurações salvas com sucesso!");

    } catch (error: any) {
        console.error("Error saving settings:", error);
        notifier.error(`Erro ao salvar configurações: ${parseSupabaseError(error)}`);
    } finally {
        setSaving(false);
    }
  }

  const inputStyles = "mt-1 block w-full bg-background text-text-main border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary py-2 px-3";
  const labelStyles = "block text-sm font-medium text-text-muted";

  if (loading) {
      return <div className="flex justify-center items-center h-64"><Spinner size="lg" /></div>
  }

  return (
    <div>
      <h1 className="text-4xl font-bold text-text-main mb-8">Configurações</h1>
      <form onSubmit={handleSave}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Business Settings Card */}
            <div className="bg-surface/80 backdrop-blur-md border border-border p-8 rounded-xl shadow-lg">
              <h2 className="text-2xl font-bold text-text-main mb-4 border-b border-border pb-3">Dados do Estabelecimento</h2>
              <div className="space-y-4 mt-6">
                <div>
                  <label htmlFor="businessName" className={labelStyles}>Nome do Estabelecimento</label>
                  <input type="text" id="businessName" name="businessName" value={settings.businessName || ''} onChange={handleInputChange} className={inputStyles} />
                </div>
                <div>
                  <label htmlFor="businessCnpj" className={labelStyles}>CNPJ</label>
                  <input type="text" id="businessCnpj" name="businessCnpj" value={settings.businessCnpj || ''} onChange={handleInputChange} className={inputStyles} />
                </div>
                <div>
                  <label htmlFor="businessAddress" className={labelStyles}>Endereço</label>
                  <input type="text" id="businessAddress" name="businessAddress" value={settings.businessAddress || ''} onChange={handleInputChange} className={inputStyles} />
                </div>
              </div>
            </div>

            {/* Loyalty Card Settings Card */}
            <div className="bg-surface/80 backdrop-blur-md border border-border p-8 rounded-xl shadow-lg">
              <h2 className="text-2xl font-bold text-text-main mb-4 border-b border-border pb-3">Faixas de Cartão Fidelidade</h2>
               <div className="space-y-4 mt-6">
                <div>
                  <label htmlFor="cardPrefix" className={labelStyles}>Prefixo</label>
                  <input type="text" id="cardPrefix" name="cardPrefix" value={settings.cardPrefix || ''} onChange={handleInputChange} className={inputStyles} />
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label htmlFor="cardStartRange" className={labelStyles}>Nº Inicial</label>
                    <input type="number" id="cardStartRange" name="cardStartRange" value={settings.cardStartRange || 0} onChange={handleInputChange} className={inputStyles} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="cardEndRange" className={labelStyles}>Nº Final</label>
                    <input type="number" id="cardEndRange" name="cardEndRange" value={settings.cardEndRange || 0} onChange={handleInputChange} className={inputStyles} />
                  </div>
                </div>
                 <p className="text-xs text-text-muted !mt-2">
                    Exemplo de cartão: <span className="font-mono bg-background p-1 rounded-md">{settings.cardPrefix}{String(settings.cardStartRange || 1).padStart(4, '0')}</span>
                </p>
              </div>
            </div>
        </div>
        <div className="flex justify-end pt-8">
          <button type="submit" disabled={saving} className="bg-primary hover:bg-primary-hover text-background font-bold py-3 px-6 rounded-lg transition-colors w-48 flex justify-center items-center disabled:bg-primary-hover">
            {saving ? <Spinner size="sm" /> : "Salvar Tudo"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;