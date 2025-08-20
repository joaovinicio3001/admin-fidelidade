
import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { navigationLinks } from '../constants';
import { supabase } from '../lib/supabaseClient';
import type { Session } from '@supabase/supabase-js';

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  user: Session['user'];
}

const Sidebar: React.FC<SidebarProps> = ({ sidebarOpen, setSidebarOpen, user }) => {
  const navigate = useNavigate();
  
  const linkClasses = "flex items-center px-4 py-3 text-text-muted hover:text-text-main rounded-lg transition-colors duration-200 group";
  const activeLinkClasses = "bg-primary/10 text-primary font-semibold border-l-4 border-primary";

  const visibleLinks = navigationLinks;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  return (
    <>
      <div className={`fixed inset-0 bg-black bg-opacity-60 z-20 transition-opacity lg:hidden ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setSidebarOpen(false)}></div>
      <div className={`fixed inset-y-0 left-0 w-64 bg-surface/80 backdrop-blur-xl border-r border-border z-30 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 lg:static lg:inset-0 transition-transform duration-300 ease-in-out flex flex-col`}>
        <div className="flex items-center justify-center mt-8 mb-6 px-4">
           <img src="https://cfbqnanfqzixbjqhoytz.supabase.co/storage/v1/object/sign/logo/Screenshot_5-removebg-preview.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV81ZDYzYTQ5Mi1kYWMzLTQ3OWQtODk2Yy1lYzI3ZTUwZTczZDQiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJsb2dvL1NjcmVlbnNob3RfNS1yZW1vdmViZy1wcmV2aWV3LnBuZyIsImlhdCI6MTc1NTE3MzUxOSwiZXhwIjo0ODc3MjM3NTE5fQ.99YOtRbuIdIcamU-qcD5wv_ugUT2Z4xuuJRvSX3sxTQ" alt="Mariah Store Logo" className="h-16 w-auto" />
        </div>
        <nav className="flex-1 overflow-y-auto px-4 pb-4 space-y-1">
          {visibleLinks.map((link) => (
            <NavLink
              key={link.name}
              to={link.path}
              className={({ isActive }) => `${linkClasses} ${isActive && !link.path.includes('#') ? activeLinkClasses : 'hover:bg-black/5 dark:hover:bg-white/5'}`}
              onClick={() => setSidebarOpen(false)}
            >
              <div className="group-hover:scale-110 transition-transform">
                {link.icon}
              </div>
              <span className="mx-4 font-semibold">{link.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto p-4 border-t border-border">
            <div className="flex items-center gap-3">
                 <img className="h-10 w-10 rounded-full object-cover" src={user.user_metadata.avatar_url || `https://ui-avatars.com/api/?name=${user.email}&background=ffb000&color=fff&bold=true`} alt="Your avatar" />
                 <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-semibold text-text-main truncate">{user.email}</p>
                    <p className="text-xs text-text-muted capitalize">Admin</p>
                 </div>
                 <button onClick={handleLogout} title="Sair" className="p-2 rounded-full text-text-muted hover:bg-black/10 hover:text-text-main dark:hover:bg-white/10 dark:hover:text-white transition-colors flex-shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                </button>
            </div>
        </div>

      </div>
      <style>{`
        /* Custom scrollbar for webkit browsers */
        .overflow-y-auto::-webkit-scrollbar {
          width: 6px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: transparent;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background-color: var(--color-border);
          border-radius: 10px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
            background-color: var(--color-text-muted);
        }
      `}</style>
    </>
  );
};

export default Sidebar;
