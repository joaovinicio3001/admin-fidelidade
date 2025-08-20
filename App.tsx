


import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabaseClient';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardPage from './pages/DashboardPage';
import POSPage from './pages/POSPage';
import CustomersPage from './pages/CustomersPage';
import ProductsPage from './pages/ProductsPage';
import PrizesPage from './pages/PrizesPage';
import ReportsPage from './pages/ReportsPage';
import LoginPage from './pages/LoginPage';
import SettingsPage from './pages/SettingsPage';
import PontuationPage from './pages/PontuationPage';
import ExtractPage from './pages/ExtractPage';
import Spinner from './components/Spinner';
import UpdatePasswordPage from './pages/UpdatePasswordPage';
import GoalsPage from './pages/GoalsPage';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';

const ProtectedLayout: React.FC<{ user: Session['user'] }> = ({ user }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const defaultPath = '/dashboard';

    return (
        <div className="flex h-screen bg-transparent text-text-main">
            <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} user={user} />
            <div className="flex-1 flex flex-col overflow-hidden">
                <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
                <main className="flex-1 overflow-x-hidden overflow-y-auto bg-transparent p-4 md:p-8">
                    <Routes>
                        <Route path="/" element={<Navigate to={defaultPath} replace />} />
                        
                        {/* All routes available to admins */}
                        <Route path="/goals" element={<GoalsPage />} />
                        <Route path="/pontuation" element={<PontuationPage />} />
                        <Route path="/extract" element={<ExtractPage />} />
                        <Route path="/customers" element={<CustomersPage />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/pos" element={<POSPage />} />
                        <Route path="/products" element={<ProductsPage />} />
                        <Route path="/prizes" element={<PrizesPage />} />
                        <Route path="/reports" element={<ReportsPage />} />
                        <Route path="/settings" element={<SettingsPage />} />

                        <Route path="*" element={<Navigate to={defaultPath} replace />} />
                    </Routes>
                </main>
            </div>
        </div>
    );
};


const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setLoading(false);
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <Spinner fullscreen />;
  }
  
  return (
    <ThemeProvider>
      <NotificationProvider>
        <HashRouter>
          <Routes>
            <Route
                path="/login"
                element={
                    !session ? <LoginPage /> : <Navigate to="/" replace />
                }
            />
            <Route
                path="/update-password"
                element={
                    <UpdatePasswordPage />
                }
            />
            <Route
                path="/*"
                element={
                    session ? <ProtectedLayout user={session.user} /> : <Navigate to="/login" replace />
                }
            />
          </Routes>
        </HashRouter>
      </NotificationProvider>
    </ThemeProvider>
  );
};

export default App;