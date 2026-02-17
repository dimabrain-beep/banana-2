import React, { useState, useEffect, useCallback } from 'react';
import { Icons } from './Icon';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastProps {
  toasts: Toast[];
  onRemove: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onRemove }) => {
  return (
    <div className="fixed top-6 right-6 z-[300] flex flex-col gap-3 pointer-events-none">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: Toast; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onRemove(toast.id), 300);
    }, toast.duration ?? 3500);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onRemove]);

  const config = {
    success: { icon: <Icons.CheckCircle className="w-4 h-4 text-lime-400" />, border: 'border-lime-400/20', bg: 'bg-lime-400/5' },
    error:   { icon: <Icons.XCircle className="w-4 h-4 text-red-400" />,    border: 'border-red-400/20',  bg: 'bg-red-400/5' },
    info:    { icon: <Icons.Info className="w-4 h-4 text-blue-400" />,       border: 'border-blue-400/20', bg: 'bg-blue-400/5' },
    warning: { icon: <Icons.AlertCircle className="w-4 h-4 text-amber-400" />, border: 'border-amber-400/20', bg: 'bg-amber-400/5' },
  }[toast.type];

  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 px-5 py-4 rounded-2xl border backdrop-blur-3xl shadow-2xl transition-all duration-300 max-w-sm
        bg-zinc-950/95 ${config.border} ${config.bg}
        ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}
    >
      {config.icon}
      <span className="text-[12px] font-semibold text-zinc-200 flex-1">{toast.message}</span>
      <button onClick={() => { setVisible(false); setTimeout(() => onRemove(toast.id), 300); }} className="text-zinc-600 hover:text-zinc-400 transition-colors">
        <Icons.Close className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

// Hook
let globalToastFn: ((msg: string, type?: ToastType, duration?: number) => void) | null = null;

export const useToast = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: ToastType = 'info', duration?: number) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(prev => [...prev, { id, message, type, duration }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  useEffect(() => { globalToastFn = addToast; return () => { globalToastFn = null; }; }, [addToast]);

  return { toasts, addToast, removeToast };
};

export const toast = (message: string, type: ToastType = 'info', duration?: number) => {
  globalToastFn?.(message, type, duration);
};
