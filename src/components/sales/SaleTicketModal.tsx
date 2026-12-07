import React, { useState } from 'react';
import { Download, Printer, RotateCcw, Share2, Check } from 'lucide-react';
import { Sale } from '../../types/store';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Modal } from '../common/Modal';

interface SaleTicketModalProps {
  open: boolean;
  sale: Sale | null;
  storeName: string;
  onClose: () => void;
  onNewSale?: () => void;
}

function paymentMethodLabel(method: Sale['paymentMethod']): string {
  switch (method) {
    case 'efectivo':
      return 'Efectivo';
    case 'transferencia':
      return 'Transferencia';
    case 'otro':
      return 'Otro medio de pago';
    case 'fiado':
      return 'Fiado (Crédito a cliente)';
  }
}

function buildPlainTextTicket(sale: Sale, storeName: string): string {
  const lines: string[] = [
    `================================`,
    `        ${storeName.toUpperCase()}`,
    `        TICKET DE VENTA`,
    `================================`,
    `Folio: ${sale.folio}`,
    `Fecha: ${formatDateTime(sale.date)}`,
    `Tipo: ${sale.saleType === 'contado' ? 'Contado' : 'Fiado'}`,
    `Pago: ${paymentMethodLabel(sale.paymentMethod)}`,
  ];

  if (sale.customerName) {
    lines.push(`Cliente: ${sale.customerName}`);
  }

  lines.push(`--------------------------------`);
  for (const item of sale.items) {
    lines.push(`${item.productName}`);
    lines.push(
      `  ${item.quantity} x ${formatCurrency(item.unitPrice)} = ${formatCurrency(item.subtotal)}`
    );
  }
  lines.push(`--------------------------------`);
  lines.push(`Subtotal: ${formatCurrency(sale.subtotal)}`);
  if (sale.discount > 0) {
    lines.push(`Descuento: -${formatCurrency(sale.discount)}`);
  }
  lines.push(`TOTAL: ${formatCurrency(sale.total)}`);
  if (sale.paymentMethod === 'efectivo' && sale.amountReceived !== undefined) {
    lines.push(`Recibido: ${formatCurrency(sale.amountReceived)}`);
    lines.push(`Cambio: ${formatCurrency(sale.change ?? 0)}`);
  }
  lines.push(`================================`);
  lines.push(`    ¡Gracias por su compra!`);
  lines.push(`================================`);
  return lines.join('\n');
}

export const SaleTicketModal: React.FC<SaleTicketModalProps> = ({
  open,
  sale,
  storeName,
  onClose,
  onNewSale,
}) => {
  const [copied, setCopied] = useState(false);

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    const content = buildPlainTextTicket(sale, storeName);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ticket_${sale.folio}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    const content = buildPlainTextTicket(sale, storeName);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Ticket ${sale.folio} - ${storeName}`,
          text: content,
        });
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      handleDownload();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ticket ${sale.folio}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Printable thermal-friendly ticket area */}
        <div
          id="thermal-ticket-print"
          className="bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-800 space-y-3"
        >
          <div className="text-center border-b border-dashed border-slate-300 pb-3">
            <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              {storeName}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Comprobante de Venta</p>
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Folio:</span>
              <span className="font-semibold text-slate-900">{sale.folio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Fecha:</span>
              <span>{formatDateTime(sale.date)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Método de pago:</span>
              <span className="font-medium">{paymentMethodLabel(sale.paymentMethod)}</span>
            </div>
            {sale.customerName && (
              <div className="flex justify-between">
                <span className="text-slate-500">Cliente:</span>
                <span className="font-semibold text-right max-w-[60%] truncate">
                  {sale.customerName}
                </span>
              </div>
            )}
          </div>

          <div className="border-t border-b border-dashed border-slate-300 py-2.5 space-y-2">
            {sale.items.map((item, idx) => (
              <div key={`${item.productId}_${idx}`} className="space-y-0.5">
                <p className="font-semibold text-slate-900 leading-snug">
                  {item.productName}
                </p>
                <div className="flex justify-between text-slate-600 tabular-nums">
                  <span>
                    {item.quantity} x {formatCurrency(item.unitPrice)}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span>{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Descuento:</span>
                <span>-{formatCurrency(sale.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
              <span>TOTAL:</span>
              <span>{formatCurrency(sale.total)}</span>
            </div>
            {sale.paymentMethod === 'efectivo' && sale.amountReceived !== undefined && (
              <>
                <div className="flex justify-between text-slate-600 pt-1">
                  <span>Importe recibido:</span>
                  <span>{formatCurrency(sale.amountReceived)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>Cambio:</span>
                  <span>{formatCurrency(sale.change ?? 0)}</span>
                </div>
              </>
            )}
          </div>

          <div className="text-center border-t border-dashed border-slate-300 pt-2.5 text-[11px] text-slate-500">
            ¡Gracias por su preferencia!
          </div>
        </div>

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-2.5 no-print">
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir ticket</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Descargar</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors whitespace-nowrap col-span-2"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Ticket copiado para compartir</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span>Compartir / Copiar ticket</span>
              </>
            )}
          </button>
        </div>

        {onNewSale && (
          <button
            type="button"
            onClick={onNewSale}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors no-print"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Nueva venta</span>
          </button>
        )}
      </div>
    </Modal>
  );
};
