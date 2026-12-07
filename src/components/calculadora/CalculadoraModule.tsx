import React, { useState } from 'react';
import { Percent, RotateCcw, Tag, TrendingUp } from 'lucide-react';
import { formatCurrency, roundMoney } from '../../utils/format';
import { ModuleHeader } from '../common/ModuleHeader';

interface CalculadoraModuleProps {
  onBack: () => void;
}

export const CalculadoraModule: React.FC<CalculadoraModuleProps> = ({
  onBack,
}) => {
  // 1. Comisiones
  const [purchaseAmount, setPurchaseAmount] = useState('1000');
  const [commissionPct, setCommissionPct] = useState('3.5');

  // 2. Ganancias
  const [buyPrice, setBuyPrice] = useState('21');
  const [sellPrice, setSellPrice] = useState('27.50');

  // 3. Precio de venta
  const [productCost, setProductCost] = useState('32');
  const [desiredMargin, setDesiredMargin] = useState('25');

  // Live computations
  const pAmt = Math.max(0, parseFloat(purchaseAmount) || 0);
  const cPct = Math.max(0, parseFloat(commissionPct) || 0);
  const commissionResult = roundMoney((pAmt * cPct) / 100);
  const totalWithCommission = roundMoney(pAmt + commissionResult);

  const bPrice = Math.max(0, parseFloat(buyPrice) || 0);
  const sPrice = Math.max(0, parseFloat(sellPrice) || 0);
  const profit = roundMoney(sPrice - bPrice);
  const marginPct = sPrice > 0 ? roundMoney((profit / sPrice) * 100) : 0;
  const markupPct = bPrice > 0 ? roundMoney((profit / bPrice) * 100) : 0;

  const cost = Math.max(0, parseFloat(productCost) || 0);
  const margin = Math.max(0, parseFloat(desiredMargin) || 0);
  const validMargin = margin < 100;
  const suggestedSalePrice =
    validMargin && cost > 0 ? roundMoney(cost / (1 - margin / 100)) : 0;
  const suggestedProfit =
    validMargin && suggestedSalePrice > 0
      ? roundMoney(suggestedSalePrice - cost)
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <ModuleHeader title="Calculadora comercial" onBack={onBack} />

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 1. Calculadora de comisiones */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#051b7f]/8 flex items-center justify-center">
                    <Percent className="w-5 h-5 text-[#051b7f]" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    Comisiones
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPurchaseAmount('');
                    setCommissionPct('');
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monto de compra ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={purchaseAmount}
                    onChange={(e) => setPurchaseAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Porcentaje de comisión (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Comisión resultante
                </span>
                <span className="text-xl font-bold text-[#051b7f]">
                  {formatCurrency(commissionResult)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                <span className="text-slate-500">Total con comisión</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(totalWithCommission)}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Calculadora de ganancias */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#051b7f]/8 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-[#051b7f]" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    Ganancias
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBuyPrice('');
                    setSellPrice('');
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio de compra ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio de venta ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">Ganancia</span>
                <span
                  className={`text-xl font-bold ${
                    profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatCurrency(profit)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                <span className="text-slate-500">Porcentaje de margen</span>
                <span className="font-bold text-[#051b7f]">
                  {marginPct.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Rendimiento sobre costo</span>
                <span className="font-semibold text-slate-700">
                  {markupPct.toFixed(2)}%
                </span>
              </div>
            </div>
          </section>

          {/* 3. Calculadora de precio de venta */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#051b7f]/8 flex items-center justify-center">
                    <Tag className="w-5 h-5 text-[#051b7f]" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    Precio de venta
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProductCost('');
                    setDesiredMargin('');
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo del producto ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={productCost}
                    onChange={(e) => setProductCost(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Margen deseado (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="99.9"
                    value={desiredMargin}
                    onChange={(e) => setDesiredMargin(e.target.value)}
                    placeholder="25"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2 tabular-nums">
              {!validMargin ? (
                <p className="text-xs font-semibold text-rose-700">
                  El margen deseado debe ser menor a 100%.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600">
                      Precio sugerido
                    </span>
                    <span className="text-xl font-bold text-[#051b7f]">
                      {formatCurrency(suggestedSalePrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                    <span className="text-slate-500">Ganancia por unidad</span>
                    <span className="font-bold text-emerald-700">
                      {formatCurrency(suggestedProfit)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
