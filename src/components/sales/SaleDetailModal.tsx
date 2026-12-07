import React, { useState } from 'react';
import { AlertTriangle, Printer, RotateCcw, XCircle } from 'lucide-react';
import { Sale } from '../../types/store';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Modal } from '../common/Modal';

interface SaleDetailModalProps {
  open: boolean;
  sale: Sale | null;
  onClose: () => void;
  onShowTicket: (sale: Sale) => void;
  onCancelOrReturn: (
    saleId: string,
    mode: 'cancelada' | 'devuelta',
    reason: string
  ) => void;
}

export const SaleDetailModal: React.FC<SaleDetailModalProps> = ({
  open,
  sale,
  onClose,
  onShowTicket,
  onCancelOrReturn,
}) => {
  const [confirmMode, setConfirmMode] = useState<'cancelada' | 'devuelta' | null>(null);
  const [reason, setReason] = useState('');

  if (!sale) return null;

  const totalUnits = sale.items.reduce((acc, i) => acc + i.quantity, 0);

  const handleConfirmReversal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmMode) return;
    onCancelOrReturn(sale.id, confirmMode, reason);
    setConfirmMode(null);
    setReason('');
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirmMode(null);
        setReason('');
        onClose();
      }}
      title={`Detalle de Venta · ${sale.folio}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Status & metadata */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Estado</span>
            <span
              className={`font-semibold ${
                sale.status === 'completada'
                  ? 'text-emerald-700'
                  : 'text-rose-700'
              }`}
            >
              {sale.status === 'completada'
                ? 'Completada'
                : sale.status === 'cancelada'
                ? 'Cancelada'
                : 'Devuelta'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Fecha y hora</span>
            <span className="font-medium text-slate-900">
              {formatDateTime(sale.date)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Tipo de venta</span>
            <span className="font-medium text-slate-900 capitalize">
              {sale.saleType} ·{' '}
              {sale.paymentMethod === 'efectivo'
                ? 'Efectivo'
                : sale.paymentMethod === 'transferencia'
                ? 'Transferencia'
                : sale.paymentMethod === 'fiado'
                ? 'Fiado'
                : 'Otro'}
            </span>
          </div>
          {sale.customerName && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Cliente</span>
              <span className="font-semibold text-[#051b7f]">{sale.customerName}</span>
            </div>
          )}
          {sale.cancelledAt && (
            <div className="pt-2 border-t border-slate-200 text-xs text-rose-700">
              <p className="font-semibold">
                Revertida el {formatDateTime(sale.cancelledAt)}
              </p>
              {sale.cancelReason && <p>Motivo: {sale.cancelReason}</p>}
            </div>
          )}
        </div>

        {/* Products */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Productos ({totalUnits} artículos)
          </h3>
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
            {sale.items.map((item, idx) => (
              <div
                key={`${item.productId}_${idx}`}
                className="p-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {item.productName}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {item.quantity} × {formatCurrency(item.unitPrice)}
                  </p>
                </div>
                <p className="font-bold text-slate-900 tabular-nums shrink-0">
                  {formatCurrency(item.subtotal)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Financial summary */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-1.5 text-sm tabular-nums">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(sale.subtotal)}</span>
          </div>
          {sale.discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Descuento</span>
              <span>-{formatCurrency(sale.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-slate-900 pt-1.5 border-t border-slate-200">
            <span>Total</span>
            <span>{formatCurrency(sale.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-600 pt-1">
            <span>Utilidad estimada</span>
            <span className="font-semibold text-emerald-700">
              {formatCurrency(sale.estimatedProfit)}
            </span>
          </div>
          {sale.paymentMethod === 'efectivo' && sale.amountReceived !== undefined && (
            <div className="flex justify-between text-xs text-slate-500">
              <span>Recibido / Cambio</span>
              <span>
                {formatCurrency(sale.amountReceived)} / {formatCurrency(sale.change ?? 0)}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        {!confirmMode ? (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onShowTicket(sale)}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Ver ticket</span>
            </button>

            {sale.status === 'completada' && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmMode('devuelta')}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm font-semibold hover:bg-amber-100 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Devolución</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode('cancelada')}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-sm font-semibold hover:bg-rose-100 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Cancelar</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleConfirmReversal}
            className="border border-rose-200 bg-rose-50/70 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5 text-rose-900">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-sm">
                  {confirmMode === 'cancelada'
                    ? 'Confirmar cancelación de venta'
                    : 'Confirmar devolución de venta'}
                </p>
                <p>
                  Se devolverán los productos al inventario y, si fue fiado, se ajustará
                  el saldo del cliente. El registro permanecerá en el historial.
                </p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Motivo (opcional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej. Producto equivocado o cambio"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmMode(null)}
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold"
              >
                No, volver
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[42px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
              >
                Confirmar {confirmMode === 'cancelada' ? 'cancelación' : 'devolución'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
