import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  DollarSign,
  Edit3,
  Eye,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
  PurchasePaymentMethod,
  StoreDatabase,
  Supplier,
  UNIT_OPTIONS,
  VISIT_FREQUENCIES,
  VisitFrequency,
} from '../../types/store';
import {
  PurchaseLineInput,
  SupplierInput,
  storeService,
} from '../../services/storeService';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  roundMoney,
  toLocalDateInput,
} from '../../utils/format';
import { ModuleHeader } from '../common/ModuleHeader';
import { Modal } from '../common/Modal';

interface ProveedoresModuleProps {
  db: StoreDatabase;
  onBack: () => void;
  onReplaceDatabase: (nextDb: StoreDatabase) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const EMPTY_SUPPLIER_FORM: SupplierInput = {
  name: '',
  phone: '',
  sellerName: '',
  visitFrequency: 'Semanal',
  approxPurchaseAmount: 0,
  lastVisitDate: toLocalDateInput(),
  notes: '',
};

interface DraftPurchaseRow {
  uid: string;
  mode: 'existing' | 'new';
  productId: string;
  newName: string;
  newCategory: ProductCategory;
  newUnit: string;
  newPresentation: string;
  newBrand: string;
  newSalePrice: number;
  newMinStock: number;
  quantity: number;
  unitCost: number;
}

export const ProveedoresModule: React.FC<ProveedoresModuleProps> = ({
  db,
  onBack,
  onReplaceDatabase,
  onNotify,
}) => {
  const [search, setSearch] = useState('');

  // Supplier create/edit form
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierForm, setSupplierForm] = useState<SupplierInput>(EMPTY_SUPPLIER_FORM);
  const [supplierFormError, setSupplierFormError] = useState<string | null>(null);

  // Register Purchase view
  const [purchaseFormOpen, setPurchaseFormOpen] = useState(false);
  const [purchaseSupplierId, setPurchaseSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(toLocalDateInput());
  const [purchasePaymentMethod, setPurchasePaymentMethod] =
    useState<PurchasePaymentMethod>('efectivo');
  const [purchaseAmountPaid, setPurchaseAmountPaid] = useState('0');
  const [purchaseLines, setPurchaseLines] = useState<DraftPurchaseRow[]>([]);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // Supplier detail view
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  // Mark payment modal
  const [paySupplier, setPaySupplier] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(toLocalDateInput());
  const [payMethod, setPayMethod] = useState<PurchasePaymentMethod>('efectivo');
  const [payError, setPayError] = useState<string | null>(null);

  const activeSuppliers = useMemo(
    () => db.suppliers.filter((s) => s.active),
    [db.suppliers]
  );

  const availableProducts = useMemo(
    () => db.products.filter((p) => !p.deletedAt),
    [db.products]
  );

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeSuppliers.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.sellerName.toLowerCase().includes(q)
      );
    });
  }, [activeSuppliers, search]);

  const totalPendingPayables = useMemo(
    () => roundMoney(activeSuppliers.reduce((acc, s) => acc + s.balance, 0)),
    [activeSuppliers]
  );

  const selectedSupplier = useMemo(
    () => activeSuppliers.find((s) => s.id === selectedSupplierId) ?? null,
    [activeSuppliers, selectedSupplierId]
  );

  const selectedSupplierPurchases = useMemo(() => {
    if (!selectedSupplier) return [];
    return db.purchases.filter((p) => p.supplierId === selectedSupplier.id);
  }, [db.purchases, selectedSupplier]);

  const selectedSupplierMovements = useMemo(() => {
    if (!selectedSupplier) return [];
    return db.supplierMovements.filter((m) => m.supplierId === selectedSupplier.id);
  }, [db.supplierMovements, selectedSupplier]);

  // Supplier Form handlers
  const openNewSupplier = () => {
    setEditingSupplier(null);
    setSupplierForm(EMPTY_SUPPLIER_FORM);
    setSupplierFormError(null);
    setSupplierFormOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setSupplierForm({
      name: s.name,
      phone: s.phone,
      sellerName: s.sellerName,
      visitFrequency: s.visitFrequency,
      approxPurchaseAmount: s.approxPurchaseAmount,
      lastVisitDate: s.lastVisitDate,
      notes: s.notes,
    });
    setSupplierFormError(null);
    setSupplierFormOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    setSupplierFormError(null);
    try {
      if (editingSupplier) {
        const nextDb = storeService.updateSupplier(
          db,
          editingSupplier.id,
          supplierForm
        );
        onReplaceDatabase(nextDb);
        onNotify('Proveedor actualizado correctamente.');
      } else {
        const res = storeService.createSupplier(db, supplierForm);
        onReplaceDatabase(res.db);
        onNotify(`Proveedor "${res.supplier.name}" registrado.`);
      }
      setSupplierFormOpen(false);
    } catch (err) {
      setSupplierFormError(
        err instanceof Error ? err.message : 'Error al guardar proveedor.'
      );
    }
  };

  // Purchase Form handlers
  const createDefaultRow = (mode: 'existing' | 'new'): DraftPurchaseRow => {
    const firstProd = availableProducts[0];
    return {
      uid: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mode,
      productId: firstProd?.id ?? '',
      newName: '',
      newCategory: 'Abarrotes',
      newUnit: 'pieza',
      newPresentation: '1 pieza',
      newBrand: '',
      newSalePrice: 0,
      newMinStock: 5,
      quantity: 1,
      unitCost: mode === 'existing' && firstProd ? firstProd.purchasePrice : 0,
    };
  };

  const openRegisterPurchase = (supplierId?: string) => {
    const targetSupplierId = supplierId || activeSuppliers[0]?.id || '';
    const firstRow = createDefaultRow(availableProducts.length > 0 ? 'existing' : 'new');
    const initialTotal = roundMoney(firstRow.quantity * firstRow.unitCost);

    setPurchaseSupplierId(targetSupplierId);
    setPurchaseDate(toLocalDateInput());
    setPurchasePaymentMethod('efectivo');
    setPurchaseLines([firstRow]);
    setPurchaseAmountPaid(String(initialTotal));
    setPurchaseError(null);
    setPurchaseFormOpen(true);
  };

  const purchaseTotal = useMemo(
    () =>
      roundMoney(
        purchaseLines.reduce(
          (acc, row) => acc + (Number(row.quantity) || 0) * (Number(row.unitCost) || 0),
          0
        )
      ),
    [purchaseLines]
  );

  const handlePaymentMethodChange = (method: PurchasePaymentMethod) => {
    setPurchasePaymentMethod(method);
    if (method === 'credito') {
      setPurchaseAmountPaid('0');
    } else {
      setPurchaseAmountPaid(String(purchaseTotal));
    }
  };

  const updateRow = (uid: string, patch: Partial<DraftPurchaseRow>) => {
    setPurchaseLines((prev) => {
      const updated = prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r));
      if (purchasePaymentMethod !== 'credito') {
        const nextTotal = roundMoney(
          updated.reduce(
            (acc, row) => acc + (Number(row.quantity) || 0) * (Number(row.unitCost) || 0),
            0
          )
        );
        setPurchaseAmountPaid(String(nextTotal));
      }
      return updated;
    });
  };

  const removeRow = (uid: string) => {
    setPurchaseLines((prev) => {
      const updated = prev.filter((r) => r.uid !== uid);
      if (purchasePaymentMethod !== 'credito') {
        const nextTotal = roundMoney(
          updated.reduce(
            (acc, row) => acc + (Number(row.quantity) || 0) * (Number(row.unitCost) || 0),
            0
          )
        );
        setPurchaseAmountPaid(String(nextTotal));
      }
      return updated;
    });
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    setPurchaseError(null);

    if (!purchaseSupplierId) {
      setPurchaseError('Selecciona un proveedor.');
      return;
    }
    if (purchaseLines.length === 0) {
      setPurchaseError('Agrega al menos un producto.');
      return;
    }

    const paidNum = roundMoney(Math.max(0, Number(purchaseAmountPaid) || 0));
    if (paidNum > purchaseTotal) {
      setPurchaseError('El monto pagado no puede ser mayor al total de la compra.');
      return;
    }

    try {
      const lines: PurchaseLineInput[] = purchaseLines.map((row) => {
        if (row.mode === 'existing') {
          return {
            mode: 'existing',
            productId: row.productId,
            quantity: Number(row.quantity),
            unitCost: Number(row.unitCost),
          };
        }
        return {
          mode: 'new',
          name: row.newName,
          category: row.newCategory,
          unit: row.newUnit,
          presentation: row.newPresentation,
          brand: row.newBrand,
          salePrice: Number(row.newSalePrice),
          minStock: Number(row.newMinStock),
          quantity: Number(row.quantity),
          unitCost: Number(row.unitCost),
        };
      });

      const result = storeService.registerPurchase(db, {
        supplierId: purchaseSupplierId,
        date: purchaseDate,
        paymentMethod: purchasePaymentMethod,
        amountPaid: paidNum,
        lines,
      });

      onReplaceDatabase(result.db);
      setPurchaseFormOpen(false);
      onNotify(`Compra ${result.purchase.folio} registrada e inventario actualizado.`);
    } catch (err) {
      setPurchaseError(
        err instanceof Error ? err.message : 'No se pudo registrar la compra.'
      );
    }
  };

  // Mark payment modal
  const openPayModal = (s: Supplier) => {
    if (s.balance <= 0) {
      onNotify('Este proveedor no tiene saldo pendiente.', true);
      return;
    }
    setPaySupplier(s);
    setPayAmount('');
    setPayDate(toLocalDateInput());
    setPayMethod('efectivo');
    setPayError(null);
  };

  const calculatedSupplierNewBalance = useMemo(() => {
    if (!paySupplier) return 0;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return paySupplier.balance;
    return roundMoney(paySupplier.balance - amt);
  }, [paySupplier, payAmount]);

  const handleSaveSupplierPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paySupplier) return;
    setPayError(null);
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Ingresa un monto mayor a 0.');
      return;
    }
    if (amt > paySupplier.balance) {
      setPayError('El monto del pago no puede superar el saldo pendiente.');
      return;
    }
    try {
      const nextDb = storeService.registerSupplierPayment(db, {
        supplierId: paySupplier.id,
        amount: amt,
        date: payDate,
        paymentMethod: payMethod,
      });
      onReplaceDatabase(nextDb);
      setPaySupplier(null);
      onNotify('Pago a proveedor registrado.');
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Error al registrar pago.');
    }
  };

  // Supplier Create/Edit View
  if (supplierFormOpen) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title={editingSupplier ? 'Editar proveedor' : 'Nuevo proveedor'}
          onBack={() => setSupplierFormOpen(false)}
        />

        <main className="max-w-2xl w-full mx-auto px-4 py-5 flex-1">
          <form
            onSubmit={handleSaveSupplier}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4"
          >
            {supplierFormError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
                {supplierFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del proveedor *
                </label>
                <input
                  type="text"
                  required
                  value={supplierForm.name}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, name: e.target.value })
                  }
                  placeholder="Ej. Distribuidora Central de Bebidas"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teléfono *
                </label>
                <input
                  type="tel"
                  required
                  value={supplierForm.phone}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, phone: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del vendedor
                </label>
                <input
                  type="text"
                  value={supplierForm.sellerName}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, sellerName: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo de visita
                </label>
                <select
                  value={supplierForm.visitFrequency}
                  onChange={(e) =>
                    setSupplierForm({
                      ...supplierForm,
                      visitFrequency: e.target.value as VisitFrequency,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  {VISIT_FREQUENCIES.map((freq) => (
                    <option key={freq} value={freq}>
                      {freq}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Monto aproximado de compra ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={supplierForm.approxPurchaseAmount}
                  onChange={(e) =>
                    setSupplierForm({
                      ...supplierForm,
                      approxPurchaseAmount: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha de última visita
                </label>
                <input
                  type="date"
                  value={supplierForm.lastVisitDate}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, lastVisitDate: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observaciones
                </label>
                <textarea
                  rows={2}
                  value={supplierForm.notes}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, notes: e.target.value })
                  }
                  placeholder="Horario de entrega, condiciones, etc."
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSupplierFormOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
              >
                Regresar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar proveedor
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  // 7.3 Register Purchase View
  if (purchaseFormOpen) {
    const paidNum = roundMoney(Math.max(0, Number(purchaseAmountPaid) || 0));
    const pendingPreview = roundMoney(Math.max(0, purchaseTotal - paidNum));

    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title="Registrar compra"
          onBack={() => setPurchaseFormOpen(false)}
        />

        <main className="max-w-3xl w-full mx-auto px-4 py-5 flex-1">
          <form onSubmit={handleSavePurchase} className="space-y-4">
            {purchaseError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
                {purchaseError}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Proveedor *
                  </label>
                  <select
                    required
                    value={purchaseSupplierId}
                    onChange={(e) => setPurchaseSupplierId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {activeSuppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha de compra *
                  </label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Product lines */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Productos comprados
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={availableProducts.length === 0}
                    onClick={() =>
                      setPurchaseLines((prev) => [...prev, createDefaultRow('existing')])
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-[#051b7f] text-[#051b7f] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#051b7f]/5 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Producto existente</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPurchaseLines((prev) => [...prev, createDefaultRow('new')])
                    }
                    className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Producto nuevo</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {purchaseLines.map((row, idx) => {
                  const rowSubtotal = roundMoney(
                    (Number(row.quantity) || 0) * (Number(row.unitCost) || 0)
                  );
                  return (
                    <div
                      key={row.uid}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-600">
                          Partida #{idx + 1} ·{' '}
                          {row.mode === 'existing' ? 'Producto existente' : 'Producto nuevo'}
                        </span>
                        {purchaseLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(row.uid)}
                            className="text-rose-600 hover:text-rose-800 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar</span>
                          </button>
                        )}
                      </div>

                      {row.mode === 'existing' ? (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Producto *
                          </label>
                          <select
                            value={row.productId}
                            onChange={(e) => {
                              const prod = availableProducts.find(
                                (p) => p.id === e.target.value
                              );
                              updateRow(row.uid, {
                                productId: e.target.value,
                                unitCost: prod ? prod.purchasePrice : row.unitCost,
                              });
                            }}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                          >
                            {availableProducts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.presentation || p.unit}) · Stock: {p.stock}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Nombre del producto nuevo *
                            </label>
                            <input
                              type="text"
                              required
                              value={row.newName}
                              onChange={(e) =>
                                updateRow(row.uid, { newName: e.target.value })
                              }
                              placeholder="Ej. Aceite Vegetal"
                              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Categoría
                            </label>
                            <select
                              value={row.newCategory}
                              onChange={(e) =>
                                updateRow(row.uid, {
                                  newCategory: e.target.value as ProductCategory,
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                            >
                              {PRODUCT_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Unidad
                            </label>
                            <select
                              value={row.newUnit}
                              onChange={(e) =>
                                updateRow(row.uid, { newUnit: e.target.value })
                              }
                              className="w-full min-h-[40px] px-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                            >
                              {UNIT_OPTIONS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Presentación
                            </label>
                            <input
                              type="text"
                              value={row.newPresentation}
                              onChange={(e) =>
                                updateRow(row.uid, { newPresentation: e.target.value })
                              }
                              placeholder="Ej. 1 litro"
                              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Precio venta ($) *
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={row.newSalePrice}
                              onChange={(e) =>
                                updateRow(row.uid, {
                                  newSalePrice: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2.5 items-end">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Cantidad *
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            required
                            value={row.quantity}
                            onChange={(e) =>
                              updateRow(row.uid, {
                                quantity: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Costo unitario ($) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={row.unitCost}
                            onChange={(e) =>
                              updateRow(row.uid, {
                                unitCost: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                          />
                        </div>

                        <div className="text-right pb-2 tabular-nums">
                          <span className="block text-[11px] text-slate-500">Subtotal</span>
                          <span className="text-sm font-bold text-slate-900">
                            {formatCurrency(rowSubtotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payment Details */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Forma de pago
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'efectivo', label: 'Efectivo' },
                      { id: 'transferencia', label: 'Transferencia' },
                      { id: 'credito', label: 'Crédito' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handlePaymentMethodChange(m.id)}
                      className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                        purchasePaymentMethod === m.id
                          ? 'bg-[#051b7f] border-[#051b7f] text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-2 border-t border-slate-100 tabular-nums">
                <div>
                  <p className="text-xs text-slate-500">Total de compra</p>
                  <p className="text-xl font-bold text-slate-900">
                    {formatCurrency(purchaseTotal)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monto pagado ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={purchaseTotal}
                    value={purchaseAmountPaid}
                    onChange={(e) => setPurchaseAmountPaid(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                  />
                </div>

                <div className="sm:text-right">
                  <p className="text-xs text-slate-500">Saldo pendiente</p>
                  <p
                    className={`text-xl font-bold ${
                      pendingPreview > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrency(pendingPreview)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setPurchaseFormOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar compra
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  // 7.5 Supplier History & Detail View
  if (selectedSupplier) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title="Detalle de proveedor"
          onBack={() => setSelectedSupplierId(null)}
          rightAction={
            <button
              type="button"
              onClick={() => openEditSupplier(selectedSupplier)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          }
        />

        <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedSupplier.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tel: {selectedSupplier.phone} · Vendedor:{' '}
                  {selectedSupplier.sellerName || 'No asignado'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Visita {selectedSupplier.visitFrequency} · Última:{' '}
                  {formatDate(selectedSupplier.lastVisitDate)} · Próxima:{' '}
                  <strong className="text-slate-800">
                    {formatDate(selectedSupplier.nextVisitDate)}
                  </strong>
                </p>
                {selectedSupplier.notes && (
                  <p className="text-xs text-slate-600 mt-1.5">
                    Obs: {selectedSupplier.notes}
                  </p>
                )}
              </div>

              <div className="sm:text-right tabular-nums">
                <p className="text-xs text-slate-500">Saldo pendiente por pagar</p>
                <p
                  className={`text-2xl font-bold ${
                    selectedSupplier.balance > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(selectedSupplier.balance)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => openRegisterPurchase(selectedSupplier.id)}
                className="min-h-[46px] px-4 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Registrar compra</span>
              </button>

              <button
                type="button"
                disabled={selectedSupplier.balance <= 0}
                onClick={() => openPayModal(selectedSupplier)}
                className="min-h-[46px] px-4 rounded-xl border border-[#051b7f] bg-white hover:bg-[#051b7f]/5 disabled:border-slate-200 disabled:text-slate-400 text-[#051b7f] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <DollarSign className="w-4 h-4" />
                <span>Marcar pago</span>
              </button>
            </div>
          </div>

          {/* Purchases list */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-800">
              Compras registradas ({selectedSupplierPurchases.length})
            </h3>

            {selectedSupplierPurchases.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Aún no hay compras registradas desde el sistema para este proveedor.
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedSupplierPurchases.map((pur) => (
                  <div
                    key={pur.id}
                    className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#051b7f]">
                        {pur.folio} · {formatDate(pur.date)}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        Total: {formatCurrency(pur.total)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      {pur.items
                        .map((i) => `${i.quantity}× ${i.productName} (${formatCurrency(i.unitCost)})`)
                        .join(', ')}
                    </p>
                    <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>
                        Pago: {pur.paymentMethod} · Pagado: {formatCurrency(pur.amountPaid)}
                      </span>
                      <span
                        className={
                          pur.pendingBalance > 0
                            ? 'font-bold text-amber-700'
                            : 'font-semibold text-emerald-700'
                        }
                      >
                        Pendiente: {formatCurrency(pur.pendingBalance)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Account movements */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-800">
              Historial de movimientos y pagos ({selectedSupplierMovements.length})
            </h3>
            {selectedSupplierMovements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Sin movimientos registrados.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100">
                {selectedSupplierMovements.map((mov) => {
                  const isCharge = mov.type === 'compra';
                  return (
                    <div
                      key={mov.id}
                      className="p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isCharge ? (
                          <ArrowUpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <ArrowDownCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 capitalize">
                            {mov.type}
                          </p>
                          <p className="text-xs text-slate-600">{mov.concept}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateTime(mov.date)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p
                          className={`text-sm font-bold ${
                            isCharge ? 'text-slate-900' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(mov.amount)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Saldo: {formatCurrency(mov.newBalance)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {renderPayModal()}
      </div>
    );
  }

  function renderPayModal() {
    return (
      <Modal
        open={Boolean(paySupplier)}
        onClose={() => setPaySupplier(null)}
        title="Marcar pago a proveedor"
      >
        {paySupplier && (
          <form onSubmit={handleSaveSupplierPayment} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-sm font-bold text-slate-900">{paySupplier.name}</p>
              <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                Saldo pendiente:{' '}
                <span className="font-bold text-amber-700">
                  {formatCurrency(paySupplier.balance)}
                </span>
              </p>
            </div>

            {payError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {payError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Monto del pago ($) *
                </label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(paySupplier.balance))}
                  className="text-xs font-bold text-[#051b7f] hover:underline"
                >
                  Pagar total
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={paySupplier.balance}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-lg font-bold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha *
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Forma de pago
                </label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as PurchasePaymentMethod)
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm tabular-nums">
              <span className="text-slate-600 font-medium">Nuevo saldo:</span>
              <span className="font-bold text-base text-emerald-700">
                {formatCurrency(calculatedSupplierNewBalance)}
              </span>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPaySupplier(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar
              </button>
            </div>
          </form>
        )}
      </Modal>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <ModuleHeader
        title="Proveedores"
        onBack={onBack}
        rightAction={
          <button
            type="button"
            onClick={openNewSupplier}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Truck className="w-4 h-4" />
            <span>Nuevo proveedor</span>
          </button>
        }
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
        {/* Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Total pendiente por pagar
            </p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalPendingPayables)}
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            <strong className="text-slate-900">{activeSuppliers.length}</strong>{' '}
            proveedores registrados
          </span>
        </div>

        {/* Instant Search */}
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar proveedor por nombre, teléfono o vendedor..."
            className="w-full min-h-[46px] pl-11 pr-4 rounded-xl bg-white border border-slate-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
          />
        </div>

        {/* Supplier Cards */}
        {filteredSuppliers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            No se encontraron proveedores con esa búsqueda.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredSuppliers.map((sup) => (
              <article
                key={sup.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {sup.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Tel: {sup.phone}
                      {sup.sellerName ? ` · ${sup.sellerName}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[11px] text-slate-500">Monto pendiente</p>
                    <p
                      className={`text-lg font-bold ${
                        sup.balance > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(sup.balance)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <span>
                    Última compra:{' '}
                    {sup.lastPurchaseAt
                      ? formatDate(sup.lastPurchaseAt)
                      : formatDate(sup.lastVisitDate)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-[#051b7f]" />
                    Próx. visita: {formatDate(sup.nextVisitDate)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openRegisterPurchase(sup.id)}
                    className="min-h-[44px] px-3 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Registrar compra</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedSupplierId(sup.id)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-4 h-4 text-[#051b7f]" />
                    <span>Ver proveedor</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {renderPayModal()}
    </div>
  );
};
