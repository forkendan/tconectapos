import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  History,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CartItem,
  ContadoPaymentMethod,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  Sale,
  SaleType,
  StoreDatabase,
} from '../../types/store';
import { storeService } from '../../services/storeService';
import {
  formatCurrency,
  formatDateTime,
  getCustomerFullName,
  isSameLocalDay,
  roundMoney,
  toLocalDateInput,
} from '../../utils/format';
import { ModuleHeader } from '../common/ModuleHeader';
import { ProductThumbnail } from '../common/ProductThumbnail';
import { Modal } from '../common/Modal';
import { SaleTicketModal } from '../sales/SaleTicketModal';
import { SaleDetailModal } from '../sales/SaleDetailModal';

interface PosModuleProps {
  db: StoreDatabase;
  preloadedProductId?: string | null;
  onClearPreloadedProduct: () => void;
  onBack: () => void;
  onReplaceDatabase: (nextDb: StoreDatabase) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const PosModule: React.FC<PosModuleProps> = ({
  db,
  preloadedProductId,
  onClearPreloadedProduct,
  onBack,
  onReplaceDatabase,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'register' | 'history'>('register');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todo' | ProductCategory>('Todo');

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Checkout modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [saleType, setSaleType] = useState<SaleType>('contado');
  const [contadoMethod, setContadoMethod] = useState<ContadoPaymentMethod>('efectivo');
  const [amountReceivedInput, setAmountReceivedInput] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  // Ticket & History modals
  const [completedTicketSale, setCompletedTicketSale] = useState<Sale | null>(null);
  const [historyFolioSearch, setHistoryFolioSearch] = useState('');
  const [historyDateFilter, setHistoryDateFilter] = useState<'hoy' | 'todo' | 'fecha'>('hoy');
  const [historySpecificDate, setHistorySpecificDate] = useState(toLocalDateInput());
  const [selectedHistorySale, setSelectedHistorySale] = useState<Sale | null>(null);

  // Active products only (4.6 rule)
  const activeProducts = useMemo(
    () => db.products.filter((p) => !p.deletedAt && p.active),
    [db.products]
  );

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    activeProducts.forEach((p) => map.set(p.id, p));
    return map;
  }, [activeProducts]);

  // Handle preloaded product from Inventory "Vender" quick button
  useEffect(() => {
    if (!preloadedProductId) return;
    const prod = productMap.get(preloadedProductId);
    if (prod && prod.stock > 0) {
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === prod.id);
        if (existing) {
          if (existing.quantity < prod.stock) {
            return prev.map((i) =>
              i.productId === prod.id ? { ...i, quantity: i.quantity + 1 } : i
            );
          }
          return prev;
        }
        return [...prev, { productId: prod.id, quantity: 1 }];
      });
      setViewMode('register');
    } else if (prod && prod.stock <= 0) {
      onNotify(`"${prod.name}" no tiene existencias disponibles.`, true);
    }
    onClearPreloadedProduct();
  }, [preloadedProductId, productMap, onClearPreloadedProduct, onNotify]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (categoryFilter !== 'Todo' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q))
      );
    });
  }, [activeProducts, search, categoryFilter]);

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product) return null;
        const subtotal = roundMoney(product.salePrice * item.quantity);
        return { ...item, product, subtotal };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, productMap]);

  const subtotal = useMemo(
    () => roundMoney(cartDetails.reduce((acc, item) => acc + item.subtotal, 0)),
    [cartDetails]
  );

  const parsedDiscount = useMemo(() => {
    const num = parseFloat(discountInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return roundMoney(Math.min(num, subtotal));
  }, [discountInput, subtotal]);

  const total = useMemo(
    () => roundMoney(Math.max(0, subtotal - parsedDiscount)),
    [subtotal, parsedDiscount]
  );

  const totalUnits = useMemo(
    () => cartDetails.reduce((acc, item) => acc + item.quantity, 0),
    [cartDetails]
  );

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify(`"${product.name}" está agotado.`, true);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          onNotify(
            `Solo hay ${product.stock} ${product.unit} disponibles de "${product.name}".`,
            true
          );
          return prev;
        }
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: roundMoney(i.quantity + 1) }
            : i
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    const prod = productMap.get(productId);
    if (!prod) return;
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    if (nextQty > prod.stock) {
      onNotify(`Existencia máxima disponible: ${prod.stock} ${prod.unit}.`, true);
      setCart((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, quantity: prod.stock } : i))
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: roundMoney(nextQty) } : i
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exactBarcode = activeProducts.find(
      (p) => p.barcode && p.barcode.toLowerCase() === q
    );
    if (exactBarcode) {
      e.preventDefault();
      addToCart(exactBarcode);
      setSearch('');
    }
  };

  const openCheckout = () => {
    if (cartDetails.length === 0) {
      onNotify('Agrega al menos un producto al carrito.', true);
      return;
    }
    setMobileCartOpen(false);
    setCheckoutError(null);
    setSaleType('contado');
    setContadoMethod('efectivo');
    setAmountReceivedInput(String(total));
    setSelectedCustomerId('');
    setCustomerSearch('');
    setCheckoutOpen(true);
  };

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return db.customers
      .filter((c) => c.active)
      .filter((c) => {
        if (!q) return true;
        const full = getCustomerFullName(c).toLowerCase();
        return (
          full.includes(q) ||
          c.cellPhone.includes(q) ||
          c.phone.includes(q)
        );
      });
  }, [db.customers, customerSearch]);

  const selectedCustomer = useMemo(
    () => db.customers.find((c) => c.id === selectedCustomerId) ?? null,
    [db.customers, selectedCustomerId]
  );

  const cashReceivedNum = useMemo(() => {
    const n = parseFloat(amountReceivedInput);
    return Number.isFinite(n) ? roundMoney(n) : 0;
  }, [amountReceivedInput]);

  const cashChange = useMemo(
    () => roundMoney(cashReceivedNum - total),
    [cashReceivedNum, total]
  );

  const handleConfirmSale = () => {
    if (isConfirming) return;
    setCheckoutError(null);

    if (saleType === 'contado' && contadoMethod === 'efectivo' && cashReceivedNum < total) {
      setCheckoutError('El monto recibido en efectivo debe ser mayor o igual al total.');
      return;
    }
    if (saleType === 'fiado' && !selectedCustomerId) {
      setCheckoutError('Debes seleccionar un cliente para registrar una venta fiada.');
      return;
    }

    setIsConfirming(true);
    try {
      const result = storeService.registerSale(db, {
        items: cartDetails.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        discount: parsedDiscount,
        saleType,
        contadoMethod,
        amountReceived:
          saleType === 'contado' && contadoMethod === 'efectivo'
            ? cashReceivedNum
            : undefined,
        customerId: saleType === 'fiado' ? selectedCustomerId : undefined,
      });

      onReplaceDatabase(result.db);
      setCart([]);
      setDiscountInput('');
      setCheckoutOpen(false);
      setCompletedTicketSale(result.sale);
      onNotify(`Venta ${result.sale.folio} registrada correctamente.`);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'No se pudo completar la venta.'
      );
    } finally {
      setIsConfirming(false);
    }
  };

  // History filtering
  const filteredHistorySales = useMemo(() => {
    const q = historyFolioSearch.trim().toLowerCase();
    const now = new Date();
    return db.sales.filter((s) => {
      if (historyDateFilter === 'hoy' && !isSameLocalDay(s.date, now)) return false;
      if (
        historyDateFilter === 'fecha' &&
        historySpecificDate &&
        toLocalDateInput(new Date(s.date)) !== historySpecificDate
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.folio.toLowerCase().includes(q) ||
        (s.customerName && s.customerName.toLowerCase().includes(q))
      );
    });
  }, [db.sales, historyDateFilter, historySpecificDate, historyFolioSearch]);

  const handleCancelOrReturnSale = (
    saleId: string,
    mode: 'cancelada' | 'devuelta',
    reason: string
  ) => {
    try {
      const nextDb = storeService.cancelOrReturnSale(db, saleId, mode, reason);
      onReplaceDatabase(nextDb);
      setSelectedHistorySale(nextDb.sales.find((s) => s.id === saleId) ?? null);
      onNotify(
        mode === 'cancelada'
          ? 'Venta cancelada e inventario restaurado.'
          : 'Devolución registrada e inventario restaurado.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al revertir venta.', true);
    }
  };

  // Reusable Cart Panel body (shared by desktop column & mobile bottom sheet)
  const renderCartBody = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900">Carrito de venta</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {totalUnits} {totalUnits === 1 ? 'producto' : 'productos'}
          </p>
        </div>
        {cartDetails.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setCart([]);
              setDiscountInput('');
            }}
            className="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            Vaciar
          </button>
        )}
      </div>

      {cartDetails.length === 0 ? (
        <div className="py-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
          <ShoppingBag className="w-10 h-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">El carrito está vacío</p>
          <p className="text-xs text-slate-400">
            Presiona el botón + en cualquier producto para agregarlo
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-y-auto max-h-[42vh] lg:max-h-[48vh] pr-1 flex-1">
          {cartDetails.map((item) => (
            <div key={item.productId} className="py-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {item.product.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatCurrency(item.product.salePrice)} c/u · Disp:{' '}
                    {item.product.stock}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(item.productId)}
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  aria-label={`Eliminar ${item.product.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    max={item.product.stock}
                    value={item.quantity}
                    onChange={(e) =>
                      updateCartQty(item.productId, parseFloat(e.target.value))
                    }
                    className="w-12 text-center text-sm font-bold text-slate-900 bg-transparent tabular-nums focus:outline-none"
                    aria-label="Cantidad"
                  />
                  <button
                    type="button"
                    disabled={item.quantity >= item.product.stock}
                    onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white disabled:opacity-40"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrency(item.subtotal)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Totals & COBRAR button */}
      <div className="pt-3 border-t border-slate-200 space-y-3 mt-2">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="pos-discount"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            Descuento ($)
          </label>
          <input
            id="pos-discount"
            type="number"
            min="0"
            step="0.50"
            max={subtotal}
            disabled={cartDetails.length === 0}
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            placeholder="0.00"
            className="w-28 min-h-[38px] px-3 rounded-lg border border-slate-300 text-right text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f] disabled:bg-slate-50"
          />
        </div>

        <div className="space-y-1 text-sm tabular-nums">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          {parsedDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Descuento</span>
              <span>-{formatCurrency(parsedDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-slate-900 pt-1">
            <span>Total</span>
            <span className="text-[#051b7f]">{formatCurrency(total)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={cartDetails.length === 0}
          onClick={openCheckout}
          className="w-full min-h-[50px] rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-200 disabled:text-slate-400 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors shadow-xs"
        >
          <CreditCard className="w-5 h-5" />
          <span>COBRAR {cartDetails.length > 0 ? formatCurrency(total) : ''}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <ModuleHeader
        title={viewMode === 'register' ? 'Punto de Venta' : 'Historial de Ventas'}
        onBack={() => {
          if (viewMode === 'history') {
            setViewMode('register');
          } else {
            onBack();
          }
        }}
        rightAction={
          viewMode === 'register' ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs font-semibold text-slate-600 tabular-nums whitespace-nowrap">
                Venta actual: {totalUnits} · {formatCurrency(total)}
              </span>
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <History className="w-4 h-4 text-[#051b7f]" />
                <span>Historial</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setViewMode('register')}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#051b7f] text-white text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              Ir a caja
            </button>
          )
        }
      />

      {viewMode === 'register' ? (
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 pb-24 lg:pb-6 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left / Main: Search, Categories & Product Grid */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Buscar por nombre o escanear código de barras..."
                  className="w-full min-h-[48px] pl-11 pr-4 rounded-xl bg-white border border-slate-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['Todo', ...PRODUCT_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-[#051b7f] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
                  No hay productos activos disponibles con esa búsqueda.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredProducts.map((product) => {
                    const inCartQty =
                      cart.find((c) => c.productId === product.id)?.quantity ?? 0;
                    const availableToAdd = product.stock - inCartQty;
                    const isOut = product.stock <= 0 || availableToAdd <= 0;

                    return (
                      <div
                        key={product.id}
                        className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductThumbnail
                            src={product.imageUrl}
                            alt={product.name}
                            sizeClass="w-14 h-14"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {product.name}
                            </h3>
                            <p className="text-xs text-slate-500 truncate">
                              {product.presentation || product.unit} · Disp:{' '}
                              <span
                                className={`font-semibold tabular-nums ${
                                  product.stock <= product.minStock
                                    ? 'text-amber-700'
                                    : 'text-slate-700'
                                }`}
                              >
                                {product.stock}
                              </span>
                            </p>
                            <p className="text-base font-bold text-[#051b7f] mt-0.5 tabular-nums">
                              {formatCurrency(product.salePrice)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => addToCart(product)}
                          aria-label={`Agregar ${product.name}`}
                          className="min-w-[48px] min-h-[48px] rounded-xl bg-[#051b7f] hover:bg-[#041566] active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 text-white flex flex-col items-center justify-center transition-all shrink-0 relative"
                        >
                          <Plus className="w-5 h-5" />
                          {inCartQty > 0 && (
                            <span className="text-[10px] font-bold leading-none mt-0.5 tabular-nums">
                              ({inCartQty})
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop Right Column: Always-visible Cart */}
            <aside className="hidden lg:block lg:col-span-5 sticky top-20 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
              {renderCartBody()}
            </aside>
          </div>
        </main>
      ) : (
        /* 5.6 POS Sales History View */
        <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historyFolioSearch}
                onChange={(e) => setHistoryFolioSearch(e.target.value)}
                placeholder="Buscar por folio (ej. V-0001) o cliente..."
                className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(['hoy', 'todo', 'fecha'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHistoryDateFilter(f)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
                    historyDateFilter === f
                      ? 'bg-[#051b7f] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {f === 'hoy' ? 'Hoy' : f === 'todo' ? 'Todas' : 'Por fecha'}
                </button>
              ))}
              {historyDateFilter === 'fecha' && (
                <input
                  type="date"
                  value={historySpecificDate}
                  onChange={(e) => setHistorySpecificDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              )}
            </div>
          </div>

          {filteredHistorySales.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
              No hay ventas registradas para esta búsqueda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredHistorySales.map((sale) => (
                <button
                  key={sale.id}
                  type="button"
                  onClick={() => setSelectedHistorySale(sale)}
                  className="w-full text-left bg-white hover:bg-slate-50 rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-[#051b7f]">
                        {sale.folio}
                      </span>
                      <span>·</span>
                      <span>{formatDateTime(sale.date)}</span>
                      {sale.status !== 'completada' && (
                        <>
                          <span>·</span>
                          <span className="font-bold text-rose-700 uppercase">
                            {sale.status}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {sale.saleType === 'fiado'
                        ? `Fiado · ${sale.customerName}`
                        : 'Venta de contado'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Método:{' '}
                      {sale.paymentMethod === 'efectivo'
                        ? 'Efectivo'
                        : sale.paymentMethod === 'transferencia'
                        ? 'Transferencia'
                        : sale.paymentMethod === 'fiado'
                        ? 'Fiado'
                        : 'Otro'}{' '}
                      · Utilidad est.: {formatCurrency(sale.estimatedProfit)}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p
                      className={`text-base font-bold ${
                        sale.status === 'completada'
                          ? 'text-slate-900'
                          : 'text-slate-400 line-through'
                      }`}
                    >
                      {formatCurrency(sale.total)}
                    </p>
                    <span className="text-xs font-semibold text-[#051b7f]">
                      Detalle
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>
      )}

      {/* Mobile Compact Sticky Bottom Bar (<= 15% mobile viewport height) */}
      {viewMode === 'register' && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="min-h-[46px] px-3 rounded-xl bg-slate-100 text-slate-900 text-left flex items-center gap-2.5 flex-1 min-w-0"
          >
            <ShoppingBag className="w-5 h-5 text-[#051b7f] shrink-0" />
            <div className="min-w-0 tabular-nums">
              <p className="text-xs font-semibold text-slate-500 truncate">
                Carrito ({totalUnits})
              </p>
              <p className="text-sm font-bold text-slate-900">
                {formatCurrency(total)}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={cartDetails.length === 0}
            onClick={openCheckout}
            className="min-h-[46px] px-5 rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold whitespace-nowrap shrink-0"
          >
            COBRAR
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet Modal */}
      <Modal
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title="Carrito de compras"
        maxWidthClass="max-w-lg"
      >
        {renderCartBody()}
      </Modal>

      {/* 5.3 & 5.4 Checkout / COBRAR Modal */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Cobrar venta"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
            <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
              {cartDetails.map((item) => (
                <div
                  key={item.productId}
                  className="flex justify-between gap-2 text-slate-700 tabular-nums"
                >
                  <span className="truncate">
                    {item.quantity}× {item.product.name}
                  </span>
                  <span className="font-semibold shrink-0">
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-200 space-y-1 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600 text-xs">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {parsedDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 text-xs">
                  <span>Descuento</span>
                  <span>-{formatCurrency(parsedDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-[#051b7f]">
                <span>Total a pagar</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          {checkoutError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {checkoutError}
            </div>
          )}

          {/* Sale Type: Contado vs Fiado */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tipo de venta
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSaleType('contado');
                  setCheckoutError(null);
                }}
                className={`min-h-[46px] rounded-xl border text-sm font-bold transition-colors ${
                  saleType === 'contado'
                    ? 'bg-[#051b7f] border-[#051b7f] text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                Contado
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaleType('fiado');
                  setCheckoutError(null);
                }}
                className={`min-h-[46px] rounded-xl border text-sm font-bold transition-colors ${
                  saleType === 'fiado'
                    ? 'bg-[#051b7f] border-[#051b7f] text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                Fiado
              </button>
            </div>
          </div>

          {saleType === 'contado' ? (
            <div className="space-y-3">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Forma de pago
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'efectivo', label: 'Efectivo' },
                      { id: 'transferencia', label: 'Transferencia' },
                      { id: 'otro', label: 'Otro' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setContadoMethod(m.id)}
                      className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold transition-colors ${
                        contadoMethod === m.id
                          ? 'bg-[#051b7f]/10 border-[#051b7f] text-[#051b7f]'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {contadoMethod === 'efectivo' && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Monto recibido
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={amountReceivedInput}
                    onChange={(e) => setAmountReceivedInput(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-lg font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAmountReceivedInput(String(total))}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
                    >
                      Exacto
                    </button>
                    {[20, 50, 100, 200, 500].map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => setAmountReceivedInput(String(bill))}
                        className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 tabular-nums"
                      >
                        ${bill}
                      </button>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between tabular-nums">
                    <span className="text-sm font-semibold text-slate-600">Cambio</span>
                    <span
                      className={`text-xl font-bold ${
                        cashChange < 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {cashChange < 0 ? 'Falta ' : ''}
                      {formatCurrency(Math.abs(cashChange))}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Fiado Customer Selector */
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Buscar y seleccionar cliente *
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Nombre o teléfono del cliente..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredCustomers.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    No se encontraron clientes.
                  </p>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = cust.id === selectedCustomerId;
                    return (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomerId(cust.id);
                          setCheckoutError(null);
                        }}
                        className={`w-full text-left p-3 flex items-center justify-between gap-2 transition-colors ${
                          isSelected ? 'bg-[#051b7f]/8' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {getCustomerFullName(cust)}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            Saldo actual: {formatCurrency(cust.balance)}
                          </p>
                        </div>
                        {isSelected && (
                          <Check className="w-5 h-5 text-[#051b7f] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {selectedCustomer && (
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-[#051b7f]/20 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-[#051b7f] shrink-0" />
                    <span className="font-bold text-slate-900 truncate">
                      {getCustomerFullName(selectedCustomer)}
                    </span>
                  </div>
                  <span className="font-bold text-[#051b7f] tabular-nums shrink-0">
                    Nuevo saldo: {formatCurrency(selectedCustomer.balance + total)}
                  </span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={
              isConfirming ||
              (saleType === 'fiado' && !selectedCustomerId) ||
              (saleType === 'contado' &&
                contadoMethod === 'efectivo' &&
                cashReceivedNum < total)
            }
            onClick={handleConfirmSale}
            className="w-full min-h-[52px] rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-200 disabled:text-slate-400 text-white text-base font-bold transition-colors"
          >
            {isConfirming ? 'Registrando...' : 'CONFIRMAR VENTA'}
          </button>
        </div>
      </Modal>

      {/* Thermal Ticket Modal after sale */}
      <SaleTicketModal
        open={Boolean(completedTicketSale)}
        sale={completedTicketSale}
        storeName={db.storeName}
        onClose={() => setCompletedTicketSale(null)}
        onNewSale={() => {
          setCompletedTicketSale(null);
          setViewMode('register');
        }}
      />

      {/* History Sale Detail Modal */}
      <SaleDetailModal
        open={Boolean(selectedHistorySale)}
        sale={selectedHistorySale}
        onClose={() => setSelectedHistorySale(null)}
        onShowTicket={(s) => setCompletedTicketSale(s)}
        onCancelOrReturn={handleCancelOrReturnSale}
      />
    </div>
  );
};
