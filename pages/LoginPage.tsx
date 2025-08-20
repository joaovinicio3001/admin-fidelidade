

import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Spinner from '../components/Spinner';
import Modal from '../components/Modal';
import { useNotifier } from '../contexts/NotificationContext';
import { parseSupabaseError } from '../lib/utils';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const notifier = useNotifier();

  const [isForgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      // Navigation will be handled by the listener in App.tsx
    } catch (error: any) {
      notifier.error(parseSupabaseError(error));
    } finally {
      setLoading(false);
    }
  };
  
  const handleForgotPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      setForgotLoading(true);

      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
          redirectTo: `${window.location.origin}/#/update-password`,
      });

      if(error){
          notifier.error(parseSupabaseError(error));
      } else {
          notifier.success('Link de recuperação enviado! Verifique seu e-mail.');
          setForgotModalOpen(false);
          setForgotEmail('');
      }
      setForgotLoading(false);
  }

  return (
    <div className="bg-background min-h-screen flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center mb-8">
            <img src="https://cfbqnanfqzixbjqhoytz.supabase.co/storage/v1/object/sign/logo/Screenshot_5-removebg-preview.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV81ZDYzYTQ5Mi1kYWMzLTQ3OWQtODk2Yy1lYzI3ZTUwZTczZDQiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJsb2dvL1NjcmVlbnNob3RfNS1yZW1vdmViZy1wcmV2aWV3LnBuZyIsImlhdCI6MTc1NTE3MzUxOSwiZXhwIjo0ODc3MjM3NTE5fQ.99YOtRbuIdIcamU-qcD5wv_ugUT2Z4xuuJRvSX3sxTQ" alt="Mariah Store Logo" className="h-20 w-auto" />
        </div>
        <div className="bg-surface/80 backdrop-blur-md border border-border shadow-2xl rounded-xl p-8 pt-10">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-text-muted text-sm font-bold mb-2" htmlFor="email">
                E-mail
              </label>
              <input
                className="w-full bg-background text-text-main border border-border rounded-lg py-3 px-4 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                id="email"
                type="email"
                placeholder="seuemail@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div>
              <div className="flex justify-between items-center">
                <label className="block text-text-muted text-sm font-bold mb-2" htmlFor="password">
                  Senha
                </label>
                 <button type="button" onClick={() => setForgotModalOpen(true)} className="text-sm text-brand hover:underline font-medium">
                  Esqueceu a senha?
                </button>
              </div>
              <input
                className="w-full bg-background text-text-main border border-border rounded-lg py-3 px-4 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                id="password"
                type="password"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div className="pt-2 space-y-4">
              <button
                className="w-full bg-primary hover:bg-primary-hover text-background font-bold py-3 px-4 rounded-lg focus:outline-none focus:shadow-outline transition-colors duration-200 flex justify-center items-center disabled:bg-primary-hover disabled:opacity-75"
                type="submit"
                disabled={loading}
              >
                {loading ? <Spinner size="sm" /> : 'Entrar'}
              </button>
            </div>
          </form>
        </div>
      </div>
      <Modal isOpen={isForgotModalOpen} onClose={() => setForgotModalOpen(false)} title="Recuperar Senha">
         <div>
            <form onSubmit={handleForgotPassword} className="space-y-4">
                <p className="text-text-muted text-sm">Digite seu e-mail para receber um link de recuperação de senha.</p>
                <div>
                    <label className="block text-text-muted text-sm font-bold mb-2" htmlFor="forgot-email">
                        E-mail
                    </label>
                     <input
                        className="w-full bg-background text-text-main border border-border rounded-lg py-3 px-4 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        id="forgot-email"
                        type="email"
                        placeholder="seuemail@exemplo.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        required
                        disabled={forgotLoading}
                    />
                </div>
                 <div className="flex justify-end gap-4 pt-4">
                    <button type="button" onClick={() => setForgotModalOpen(false)} className="bg-white/10 text-text-main font-bold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors">Cancelar</button>
                    <button type="submit" disabled={forgotLoading} className="bg-primary hover:bg-primary-hover text-background font-bold py-2 px-4 rounded-lg focus:outline-none focus:shadow-outline transition-colors duration-200 flex justify-center items-center disabled:bg-primary-hover disabled:opacity-75">
                         {forgotLoading ? <Spinner size="sm" /> : 'Enviar'}
                    </button>
                </div>
            </form>
         </div>
      </Modal>
    </div>
  );
};

export default LoginPage;