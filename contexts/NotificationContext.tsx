import React, { createContext, useState, useContext, ReactNode, useCallback, useMemo } from 'react';
import Notifier from '../components/Notifier';

export type NotificationType = 'success' | 'error' | 'info';

export interface Notification {
  id: number;
  message: string;
  type: NotificationType;
}

interface NotificationContextType {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifier = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifier must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = useCallback((message: string, type: NotificationType) => {
    const newNotification: Notification = {
      id: new Date().getTime(),
      message,
      type,
    };
    setNotifications(prev => [...prev, newNotification]);
  }, []);

  const removeNotification = useCallback((id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const contextValue = useMemo(() => ({
    success: (message: string) => addNotification(message, 'success'),
    error: (message: string) => addNotification(message, 'error'),
    info: (message: string) => addNotification(message, 'info'),
  }), [addNotification]);

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      <Notifier notifications={notifications} removeNotification={removeNotification} />
    </NotificationContext.Provider>
  );
};
