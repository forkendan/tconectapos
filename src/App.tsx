/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AppModule, StoreDatabase } from './types/store';
import { storeService } from './services/storeService';
import { HomeDashboard } from './components/home/HomeDashboard';
import { InventoryModule } from './components/inventory/InventoryModule';
import { PosModule } from './components/pos/PosModule';
import { FiadosModule } from './components/fiados/FiadosModule';
import { ProveedoresModule } from './components/proveedores/ProveedoresModule';
import { CalculadoraModule } from './components/calculadora/CalculadoraModule';

interface ToastState {
  id: number;
  message: string;
  isError: boolean;
}

export default function App() {
  const [db, setDb] = useState<StoreDatabase>(() => storeService.loadDatabase());
  const [activeModule, setActiveModule] = useState<AppModule>('home');
  const [preloadedPosProductId, setPreloadedPosProductId] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const summary = useMemo(() => storeService.getDashboardSummary(db), [db]);

  const notify = useCallback((message: string, isError = false) => {
    const id = Date.now();
    setToast({ id, message, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const handleQuickSellProduct = useCallback((productId: string) => {
    setPreloadedPosProductId(productId);
    setActiveModule('pos');
  }, []);

  const clearPreloadedProduct = useCallback(() => {
    setPreloadedPosProductId(null);
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-slate-900">
      {activeModule === 'home' && (
        <HomeDashboard
          db={db}
          summary={summary}
          onSelectModule={setActiveModule}
          onReplaceDatabase={setDb}
          onNotify={notify}
        />
      )}

      {activeModule === 'pos' && (
        <PosModule
          db={db}
          preloadedProductId={preloadedPosProductId}
          onClearPreloadedProduct={clearPreloadedProduct}
          onBack={() => setActiveModule('home')}
          onReplaceDatabase={setDb}
          onNotify={notify}
        />
      )}

      {activeModule === 'inventory' && (
        <InventoryModule
          db={db}
          onBack={() => setActiveModule('home')}
          onReplaceDatabase={setDb}
          onQuickSellProduct={handleQuickSellProduct}
          onNotify={notify}
        />
      )}

      {activeModule === 'fiados' && (
        <FiadosModule
          db={db}
          onBack={() => setActiveModule('home')}
          onReplaceDatabase={setDb}
          onNotify={notify}
        />
      )}

      {activeModule === 'proveedores' && (
        <ProveedoresModule
          db={db}
          onBack={() => setActiveModule('home')}
          onReplaceDatabase={setDb}
          onNotify={notify}
        />
      )}

      {activeModule === 'calculadora' && (
        <CalculadoraModule onBack={() => setActiveModule('home')} />
      )}

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 pointer-events-auto"
        >
          <div
            className={`rounded-2xl px-4 py-3 shadow-lg border flex items-center justify-between gap-3 text-sm font-semibold ${
              toast.isError
                ? 'bg-rose-950 text-white border-rose-800'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.isError ? (
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="truncate">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 rounded-lg hover:bg-white/10 shrink-0"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
