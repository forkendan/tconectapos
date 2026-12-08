import {
  AlertTriangle,
  Calculator,
  ChevronRight,
  Database,
  Download,
  Package,
  RefreshCw,
  ShoppingCart,
  Truck,
  Upload,
  Users,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { DashboardSummary, storeService } from '../../services/storeService';
import { AppModule, StoreDatabase } from '../../types/store';
import { formatCurrency } from '../../utils/format';
import { Modal } from '../common/Modal';

interface HomeDashboardProps {
  db: StoreDatabase;
  summary: DashboardSummary;
  onSelectModule: (module: AppModule) => void;
  onReplaceDatabase: (nextDb: StoreDatabase) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  db,
  summary,
  onSelectModule,
  onReplaceDatabase,
  onNotify,
}) => {
  const [backupOpen, setBackupOpen] = useState(false);
  const [storeNameInput, setStoreNameInput] = useState(db.storeName);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayFormatted = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const json = storeService.exportJSON(db);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadFile(json, `respaldo_tiendita_${dateStamp}.json`, 'application/json;charset=utf-8');
    onNotify('Respaldo JSON descargado correctamente.');
  };

  const handleExportCSV = (target: 'productos' | 'ventas' | 'fiados' | 'proveedores') => {
    const csv = storeService.exportCSV(db, target);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadFile(csv, `${target}_${dateStamp}.csv`, 'text/csv;charset=utf-8');
    onNotify(`Archivo CSV de ${target} descargado.`);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const restored = storeService.importJSON(text);
        onReplaceDatabase(restored);
        setStoreNameInput(restored.storeName);
        setBackupOpen(false);
        onNotify('Respaldo restaurado correctamente.');
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'No se pudo importar el archivo.',
          true
        );
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleSaveStoreName = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = storeService.updateStoreName(db, storeNameInput);
      onReplaceDatabase(updated);
      onNotify('Nombre de la tienda actualizado.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al guardar nombre.', true);
    }
  };

  const handleResetDemo = () => {
    const resetDb = storeService.resetDemoData();
    onReplaceDatabase(resetDb);
    setStoreNameInput(resetDb.storeName);
    setConfirmReset(false);
    setBackupOpen(false);
    onNotify('Datos iniciales de demostración restaurados.');
  };

  const secondaryModules: Array<{
    id: AppModule;
    title: string;
    subtitle: string;
    detail: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'inventory',
      title: 'PRODUCTOS / INVENTARIO',
      subtitle: 'Catálogo, existencias y ventas',
      detail: `${summary.activeProductsCount} productos activos`,
      icon: <Package className="w-6 h-6 text-[#051b7f]" />,
    },
    {
      id: 'fiados',
      title: 'FIADOS',
      subtitle: 'Clientes y cuentas por cobrar',
      detail: `${formatCurrency(summary.pendingReceivables)} por cobrar`,
      icon: <Users className="w-6 h-6 text-[#051b7f]" />,
    },
    {
      id: 'proveedores',
      title: 'PROVEEDORES',
      subtitle: 'Compras y cuentas por pagar',
      detail: `${formatCurrency(summary.pendingPayables)} por pagar`,
      icon: <Truck className="w-6 h-6 text-[#051b7f]" />,
    },
    {
      id: 'calculadora',
      title: 'CALCULADORA',
      subtitle: 'Comisiones, ganancias y precios',
      detail: '3 herramientas comerciales',
      icon: <Calculator className="w-6 h-6 text-[#051b7f]" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="inline-flex items-center bg-[#051b7f] px-3.5 py-2 rounded-xl">
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/logo_2bfc0e3a.png`}
                alt="T-CONECTA"
                className="h-5 sm:h-6 w-auto object-contain"
              />
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-500 capitalize whitespace-nowrap">
              {todayFormatted}
            </span>
            <button
              type="button"
              onClick={() => {
                setStoreNameInput(db.storeName);
                setBackupOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4 text-[#051b7f]" />
              <span>Respaldo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 flex-1">
        {/* Quick Summary Strip */}
        <section aria-label="Resumen rápido">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-800">Resumen del día</h2>
            <span className="text-xs text-slate-500 sm:hidden capitalize">
              {todayFormatted}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs col-span-2 sm:col-span-1">
              <p className="text-xs font-medium text-slate-500">Ventas del día</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(summary.todaySalesTotal)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {summary.todaySalesCount}{' '}
                {summary.todaySalesCount === 1 ? 'operación' : 'operaciones'}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Pendiente de cobrar</p>
              <p className="text-lg sm:text-xl font-bold text-[#051b7f] mt-1 tabular-nums">
                {formatCurrency(summary.pendingReceivables)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Clientes fiados</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Pendiente de pagar</p>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(summary.pendingPayables)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Proveedores</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Productos</p>
              <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {summary.activeProductsCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">Activos en catálogo</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Stock bajo</p>
              <div className="flex items-center gap-2 mt-1">
                <p
                  className={`text-lg sm:text-xl font-bold tabular-nums ${
                    summary.lowStockCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {summary.lowStockCount}
                </p>
                {summary.lowStockCount > 0 && (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {summary.lowStockCount > 0 ? 'Requieren surtido' : 'Todo en orden'}
              </p>
            </div>
          </div>
        </section>

        {/* Primary Focal Module: PUNTO DE VENTA */}
        <section aria-label="Módulos principales" className="space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Accesos principales</h2>

          <button
            type="button"
            onClick={() => onSelectModule('pos')}
            className="w-full text-left bg-[#051b7f] hover:bg-[#041566] active:scale-[0.995] transition-all rounded-2xl p-5 sm:p-6 text-white shadow-sm flex items-center justify-between gap-4 group"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <ShoppingCart className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-lg sm:text-xl font-bold tracking-tight">
                  PUNTO DE VENTA
                </p>
                <p className="text-sm text-indigo-100 mt-0.5">
                  Cobrar ventas rápido de contado o fiado y emitir ticket
                </p>
              </div>
            </div>

            <div className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#051b7f] font-bold text-sm inline-flex items-center gap-1.5 shrink-0">
              <span>Abrir caja</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Remaining 4 Main Module Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {secondaryModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className="w-full text-left bg-white hover:bg-slate-50/70 active:scale-[0.995] transition-all rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex items-center justify-between gap-4 group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#051b7f]/8 flex items-center justify-center shrink-0">
                    {mod.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-slate-600 truncate">{mod.subtitle}</p>
                    <p className="text-xs font-medium text-[#051b7f] mt-1 tabular-nums">
                      {mod.detail}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#051b7f] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Backup & Store Settings Modal */}
      <Modal
        open={backupOpen}
        onClose={() => {
          setBackupOpen(false);
          setConfirmReset(false);
        }}
        title="Respaldo y Configuración"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-6">
          {/* Store name */}
          <form onSubmit={handleSaveStoreName} className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Nombre de la tienda (aparece en los tickets)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                required
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#051b7f] text-white text-sm font-semibold hover:bg-[#041566] whitespace-nowrap"
              >
                Guardar
              </button>
            </div>
          </form>

          {/* JSON Backup */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Respaldo completo (JSON)
            </h3>
            <p className="text-xs text-slate-600">
              Guarda o restaura todos tus productos, ventas, fiados, proveedores e
              historiales.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJSON}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#051b7f] text-white text-sm font-semibold hover:bg-[#041566] flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Importar JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJSON}
                className="hidden"
              />
            </div>
          </div>

          {/* CSV Exports */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Exportar hojas de cálculo (CSV)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleExportCSV('productos')}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Productos CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCSV('ventas')}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ventas CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCSV('fiados')}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Fiados CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCSV('proveedores')}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Proveedores CSV</span>
              </button>
            </div>
          </div>

          {/* Reset Demo Data */}
          <div className="pt-2 border-t border-slate-100">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[42px] px-4 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restablecer datos de demostración</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5">
                <p className="text-xs font-semibold text-rose-900">
                  ¿Seguro? Esto reemplazará los datos actuales por los datos iniciales de
                  demostración.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="flex-1 min-h-[40px] rounded-lg bg-rose-600 text-white text-xs font-semibold"
                  >
                    Sí, restablecer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
