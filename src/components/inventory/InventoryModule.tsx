import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Edit3,
  History,
  ImagePlus,
  Plus,
  Search,
  ShoppingCart,
} from 'lucide-react';
import {
  InventoryMovementType,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  Sale,
  StoreDatabase,
  UNIT_OPTIONS,
} from '../../types/store';
import {
  InventoryAdjustmentInput,
  ProductInput,
  storeService,
} from '../../services/storeService';
import {
  formatCurrency,
  formatDateTime,
  isSameLocalDay,
  roundMoney,
  toLocalDateInput,
} from '../../utils/format';
import { ModuleHeader } from '../common/ModuleHeader';
import { ProductThumbnail } from '../common/ProductThumbnail';
import { Modal } from '../common/Modal';
import { SaleDetailModal } from '../sales/SaleDetailModal';
import { SaleTicketModal } from '../sales/SaleTicketModal';

interface InventoryModuleProps {
  db: StoreDatabase;
  onBack: () => void;
  onReplaceDatabase: (nextDb: StoreDatabase) => void;
  onQuickSellProduct: (productId: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const MOVEMENT_TYPE_LABELS: Record<InventoryMovementType, string> = {
  inventario_inicial: 'Inventario inicial',
  entrada_compra: 'Entrada por compra',
  salida_venta: 'Salida por venta',
  devolucion: 'Devolución',
  ajuste_positivo: 'Ajuste positivo',
  ajuste_negativo: 'Ajuste negativo',
  merma: 'Merma',
};

const EMPTY_FORM: ProductInput = {
  name: '',
  barcode: '',
  sku: '',
  purchasePrice: 0,
  salePrice: 0,
  stock: 0,
  minStock: 5,
  unit: 'pieza',
  presentation: '',
  category: 'Abarrotes',
  brand: '',
  description: '',
  imageUrl: '',
  active: true,
};

export const InventoryModule: React.FC<InventoryModuleProps> = ({
  db,
  onBack,
  onReplaceDatabase,
  onQuickSellProduct,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'productos' | 'ventas'>('productos');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todo' | ProductCategory>('Todo');

  // Product Form View state
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Inventory Entry / Adjustment Modal
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjustType, setAdjustType] =
    useState<InventoryAdjustmentInput['type']>('entrada_compra');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustCost, setAdjustCost] = useState('');
  const [adjustConcept, setAdjustConcept] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Movement History Modal
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);

  // Sales tab state (4.4)
  const [salesRange, setSalesRange] = useState<'hoy' | '7dias' | 'todo' | 'fecha'>('hoy');
  const [salesSpecificDate, setSalesSpecificDate] = useState(toLocalDateInput());
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [ticketSale, setTicketSale] = useState<Sale | null>(null);

  const visibleProducts = useMemo(
    () => db.products.filter((p) => !p.deletedAt),
    [db.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleProducts.filter((p) => {
      if (categoryFilter !== 'Todo' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [visibleProducts, search, categoryFilter]);

  const productMovements = useMemo(() => {
    if (!historyProduct) return [];
    return db.inventoryMovements.filter((m) => m.productId === historyProduct.id);
  }, [db.inventoryMovements, historyProduct]);

  // Sales tab computations
  const todayStats = useMemo(() => {
    const now = new Date();
    const todaySales = db.sales.filter(
      (s) => s.status === 'completada' && isSameLocalDay(s.date, now)
    );
    return {
      count: todaySales.length,
      total: roundMoney(todaySales.reduce((acc, s) => acc + s.total, 0)),
    };
  }, [db.sales]);

  const filteredSales = useMemo(() => {
    const now = new Date();
    return db.sales.filter((s) => {
      if (salesRange === 'hoy') return isSameLocalDay(s.date, now);
      if (salesRange === '7dias') {
        const d = new Date(s.date);
        const diffDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
      }
      if (salesRange === 'fecha' && salesSpecificDate) {
        return toLocalDateInput(new Date(s.date)) === salesSpecificDate;
      }
      return true;
    });
  }, [db.sales, salesRange, salesSpecificDate]);

  // Open new product form
  const handleOpenNewProduct = () => {
    setEditingProduct(null);
    setFormData(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  // Open edit product form (all fields editable, including prices & stock)
  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      barcode: product.barcode ?? '',
      sku: product.sku ?? '',
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      stock: product.stock,
      minStock: product.minStock,
      unit: product.unit,
      presentation: product.presentation,
      category: product.category,
      brand: product.brand,
      description: product.description ?? '',
      imageUrl: product.imageUrl ?? '',
      active: product.active,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 400;
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          setFormData((prev) => ({ ...prev, imageUrl: dataUrl }));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (!formData.name.trim()) {
        setFormError('El nombre del producto es obligatorio.');
        return;
      }
      if (
        !Number.isFinite(formData.purchasePrice) ||
        formData.purchasePrice < 0 ||
        !Number.isFinite(formData.salePrice) ||
        formData.salePrice < 0
      ) {
        setFormError('Ingresa precios numéricos válidos mayores o iguales a 0.');
        return;
      }
      if (
        !Number.isFinite(formData.stock) ||
        formData.stock < 0 ||
        !Number.isFinite(formData.minStock) ||
        formData.minStock < 0
      ) {
        setFormError('Las existencias y stock mínimo deben ser números mayores o iguales a 0.');
        return;
      }

      if (editingProduct) {
        const res = storeService.updateProduct(db, editingProduct.id, formData);
        onReplaceDatabase(res.db);
        onNotify(`Producto "${res.product.name}" actualizado.`);
      } else {
        const res = storeService.createProduct(db, formData);
        onReplaceDatabase(res.db);
        onNotify(`Producto "${res.product.name}" registrado.`);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al guardar producto.');
    }
  };

  const handleOpenAdjust = (product: Product) => {
    setAdjustProduct(product);
    setAdjustType('entrada_compra');
    setAdjustQty('');
    setAdjustCost(String(product.purchasePrice));
    setAdjustConcept('Entrada de mercancía');
    setAdjustError(null);
  };

  const computedNewStock = useMemo(() => {
    if (!adjustProduct) return 0;
    const qtyNum = Number(adjustQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return adjustProduct.stock;
    const isAdd = adjustType === 'entrada_compra' || adjustType === 'ajuste_positivo';
    return roundMoney(adjustProduct.stock + (isAdd ? qtyNum : -qtyNum));
  }, [adjustProduct, adjustQty, adjustType]);

  const handleSaveAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProduct) return;
    setAdjustError(null);
    const qtyNum = Number(adjustQty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setAdjustError('Ingresa una cantidad mayor a 0.');
      return;
    }
    if (computedNewStock < 0) {
      setAdjustError('No se permiten existencias negativas.');
      return;
    }
    try {
      const parsedCost =
        adjustCost.trim() !== '' && Number.isFinite(Number(adjustCost))
          ? Number(adjustCost)
          : undefined;
      const nextDb = storeService.adjustInventory(db, {
        productId: adjustProduct.id,
        type: adjustType,
        quantity: qtyNum,
        unitCost: adjustType === 'entrada_compra' ? parsedCost : undefined,
        concept: adjustConcept || MOVEMENT_TYPE_LABELS[adjustType],
      });
      onReplaceDatabase(nextDb);
      setAdjustProduct(null);
      onNotify('Inventario actualizado correctamente.');
    } catch (err) {
      setAdjustError(
        err instanceof Error ? err.message : 'No se pudo actualizar el inventario.'
      );
    }
  };

  const handleCancelOrReturnSale = (
    saleId: string,
    mode: 'cancelada' | 'devuelta',
    reason: string
  ) => {
    try {
      const nextDb = storeService.cancelOrReturnSale(db, saleId, mode, reason);
      onReplaceDatabase(nextDb);
      const updatedSale = nextDb.sales.find((s) => s.id === saleId) ?? null;
      setSelectedSale(updatedSale);
      onNotify(
        mode === 'cancelada'
          ? 'Venta cancelada e inventario restaurado.'
          : 'Devolución registrada e inventario restaurado.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al revertir venta.', true);
    }
  };

  // Dedicated Product Create/Edit Form View
  if (formOpen) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title={editingProduct ? 'Editar producto' : 'Nuevo producto'}
          onBack={() => setFormOpen(false)}
        />

        <main className="max-w-2xl w-full mx-auto px-4 py-5 flex-1">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5"
          >
            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
                {formError}
              </div>
            )}

            {/* Photo upload */}
            <div className="flex items-center gap-4">
              <ProductThumbnail
                src={formData.imageUrl}
                alt={formData.name || 'Vista previa'}
                sizeClass="w-20 h-20"
              />
              <div className="space-y-1.5 flex-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Fotografía del producto
                </label>
                <div className="flex flex-wrap gap-2">
                  <label className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-[#051b7f]" />
                    <span>Subir imagen</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {formData.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, imageUrl: '' }))}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 hover:text-rose-700"
                    >
                      Quitar foto
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej. Refresco de Cola"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Categoría *
                </label>
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      category: e.target.value as ProductCategory,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Marca
                </label>
                <input
                  type="text"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="Ej. Del Valle"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Precio de compra *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.purchasePrice}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      purchasePrice: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Precio de venta *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.salePrice}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      salePrice: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingProduct ? 'Existencias actuales *' : 'Existencia inicial *'}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={formData.stock}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      stock: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stock mínimo *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={formData.minStock}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minStock: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unidad de medida *
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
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
                  Presentación o contenido
                </label>
                <input
                  type="text"
                  value={formData.presentation}
                  onChange={(e) =>
                    setFormData({ ...formData, presentation: e.target.value })
                  }
                  placeholder="Ej. 600 ml, 1 kg, 12 piezas"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código de barras (opcional)
                </label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  placeholder="Ej. 7501055300075"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SKU (opcional)
                </label>
                <input
                  type="text"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="Ej. BEB-001"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción opcional
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Notas breves sobre el producto"
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Producto activo
                </span>
                <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, active: true })}
                    className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                      formData.active
                        ? 'bg-[#051b7f] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sí, activo
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, active: false })}
                    className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                      !formData.active
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    No, inactivo
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50"
              >
                Regresar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <ModuleHeader
        title="Productos e Inventario"
        onBack={onBack}
        rightAction={
          <button
            type="button"
            onClick={handleOpenNewProduct}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo producto</span>
          </button>
        }
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
        {/* Section Tabs: Productos vs Ventas */}
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200/90 rounded-xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('productos')}
            className={`flex-1 sm:flex-initial min-h-[42px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
              activeTab === 'productos'
                ? 'bg-[#051b7f] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Productos ({visibleProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ventas')}
            className={`flex-1 sm:flex-initial min-h-[42px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
              activeTab === 'ventas'
                ? 'bg-[#051b7f] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ventas ({db.sales.length})
          </button>
        </div>

        {activeTab === 'productos' ? (
          <>
            {/* 80px Promotional Loyalty Card */}
            <div className="h-[80px] rounded-2xl bg-[#051b7f] text-white px-4 sm:px-5 flex items-center justify-between gap-4 shadow-xs">
              <p className="text-xs sm:text-sm font-semibold leading-snug">
                Registra 50 productos y gana 100 puntos de lealtad. Válido por 1 mes
              </p>
              <div className="text-right shrink-0 tabular-nums">
                <p className="text-base sm:text-lg font-bold">
                  {Math.min(visibleProducts.length, 50)} / 50
                </p>
                <p className="text-[11px] text-indigo-200">productos</p>
              </div>
            </div>

            {/* Search & Category Filters */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, código de barras, SKU o marca..."
                  className="w-full min-h-[46px] pl-11 pr-4 rounded-xl bg-white border border-slate-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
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
            </div>

            {/* Product List */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No se encontraron productos con ese criterio.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('Todo');
                  }}
                  className="mt-3 min-h-[40px] px-4 rounded-xl bg-slate-100 text-xs font-bold text-[#051b7f]"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredProducts.map((product) => {
                  const isLowStock = product.stock <= product.minStock;
                  return (
                    <article
                      key={product.id}
                      className={`bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3.5 ${
                        !product.active ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <ProductThumbnail
                          src={product.imageUrl}
                          alt={product.name}
                          sizeClass="w-16 h-16"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-slate-900 leading-tight">
                              {product.name}
                            </h3>
                            {!product.active && (
                              <span className="text-xs font-semibold text-slate-500 shrink-0">
                                Inactivo
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-500 mt-1">
                            {product.category}
                            {product.presentation ? ` · ${product.presentation}` : ''}
                            {product.brand ? ` · ${product.brand}` : ''}
                          </p>

                          <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-100 text-xs tabular-nums">
                            <div>
                              <span className="block text-slate-500">Compra</span>
                              <span className="font-semibold text-slate-800">
                                {formatCurrency(product.purchasePrice)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-500">Venta</span>
                              <span className="font-bold text-[#051b7f]">
                                {formatCurrency(product.salePrice)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-500">Existencias</span>
                              <span
                                className={`font-bold ${
                                  isLowStock ? 'text-amber-700' : 'text-slate-900'
                                }`}
                              >
                                {product.stock} {product.unit}
                              </span>
                            </div>
                          </div>

                          {isLowStock && (
                            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>
                                {product.stock === 0
                                  ? 'Sin existencias'
                                  : `Stock bajo (mín. ${product.minStock})`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditProduct(product)}
                          className="min-h-[42px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenAdjust(product)}
                          className="min-h-[42px] px-2.5 rounded-xl border border-[#051b7f]/25 bg-[#051b7f]/5 hover:bg-[#051b7f]/10 text-[#051b7f] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" />
                          <span>Ingresar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setHistoryProduct(product)}
                          className="min-h-[42px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Movimientos</span>
                        </button>

                        <button
                          type="button"
                          disabled={!product.active || product.stock <= 0}
                          onClick={() => onQuickSellProduct(product.id)}
                          className="min-h-[42px] px-2.5 rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Vender</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* 4.4 Historial de Ventas integrado */
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Total vendido hoy</p>
                <p className="text-xl font-bold text-[#051b7f] mt-1 tabular-nums">
                  {formatCurrency(todayStats.total)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">Operaciones de hoy</p>
                <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {todayStats.count}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 sm:col-span-1">
                <p className="text-xs text-slate-500">Mostrando en filtro</p>
                <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {filteredSales.length} ventas
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['hoy', '7dias', 'todo', 'fecha'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSalesRange(r)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
                    salesRange === r
                      ? 'bg-[#051b7f] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {r === 'hoy'
                    ? 'Ventas de hoy'
                    : r === '7dias'
                    ? 'Últimos 7 días'
                    : r === 'todo'
                    ? 'Todas'
                    : 'Por fecha'}
                </button>
              ))}
              {salesRange === 'fecha' && (
                <input
                  type="date"
                  value={salesSpecificDate}
                  onChange={(e) => setSalesSpecificDate(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                />
              )}
            </div>

            {filteredSales.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
                No hay ventas registradas para el rango seleccionado.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredSales.map((sale) => {
                  const totalItems = sale.items.reduce((a, i) => a + i.quantity, 0);
                  return (
                    <button
                      key={sale.id}
                      type="button"
                      onClick={() => setSelectedSale(sale)}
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
                          {sale.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                        </p>
                        <p className="text-xs text-slate-500">
                          {totalItems} {totalItems === 1 ? 'artículo' : 'artículos'} · Pago:{' '}
                          {sale.paymentMethod === 'efectivo'
                            ? 'Efectivo'
                            : sale.paymentMethod === 'transferencia'
                            ? 'Transferencia'
                            : sale.paymentMethod === 'fiado'
                            ? `Fiado (${sale.customerName})`
                            : 'Otro'}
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
                          Ver detalle
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 4.3 Inventory Entry / Adjustment Modal */}
      <Modal
        open={Boolean(adjustProduct)}
        onClose={() => setAdjustProduct(null)}
        title="Ingreso y ajuste de inventario"
      >
        {adjustProduct && (
          <form onSubmit={handleSaveAdjust} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="text-sm font-bold text-slate-900">{adjustProduct.name}</p>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Existencias actuales:{' '}
                <span className="font-bold text-slate-900">
                  {adjustProduct.stock} {adjustProduct.unit}
                </span>
              </p>
            </div>

            {adjustError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {adjustError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tipo de movimiento
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'entrada_compra', label: 'Entrada mercancía' },
                    { id: 'ajuste_positivo', label: 'Ajuste positivo (+)' },
                    { id: 'ajuste_negativo', label: 'Ajuste negativo (-)' },
                    { id: 'merma', label: 'Registro de merma' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAdjustType(opt.id);
                      setAdjustConcept(opt.label);
                    }}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                      adjustType === opt.id
                        ? 'bg-[#051b7f] border-[#051b7f] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cantidad ({adjustProduct.unit}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              {adjustType === 'entrada_compra' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Costo unitario (opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={adjustCost}
                    onChange={(e) => setAdjustCost(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Concepto del movimiento *
              </label>
              <input
                type="text"
                required
                value={adjustConcept}
                onChange={(e) => setAdjustConcept(e.target.value)}
                placeholder="Ej. Surtido de proveedor o conteo físico"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm tabular-nums">
              <span className="text-slate-600 font-medium">Nuevo total de existencias:</span>
              <span
                className={`font-bold text-base ${
                  computedNewStock < 0 ? 'text-rose-700' : 'text-[#051b7f]'
                }`}
              >
                {computedNewStock} {adjustProduct.unit}
              </span>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setAdjustProduct(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar movimiento
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* 4.5 Product Movement History Modal */}
      <Modal
        open={Boolean(historyProduct)}
        onClose={() => setHistoryProduct(null)}
        title={`Movimientos · ${historyProduct?.name ?? ''}`}
        maxWidthClass="max-w-xl"
      >
        {historyProduct && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600">Existencias actuales</span>
              <span className="font-bold text-sm text-[#051b7f] tabular-nums">
                {historyProduct.stock} {historyProduct.unit}
              </span>
            </div>

            {productMovements.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                Sin movimientos registrados.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {productMovements.map((mov) => {
                  const isEntry =
                    mov.type === 'inventario_inicial' ||
                    mov.type === 'entrada_compra' ||
                    mov.type === 'ajuste_positivo' ||
                    mov.type === 'devolucion';
                  return (
                    <div key={mov.id} className="p-3.5 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isEntry ? (
                          <ArrowUpCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <ArrowDownCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {MOVEMENT_TYPE_LABELS[mov.type]}
                          </p>
                          <p className="text-xs text-slate-600">{mov.concept}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateTime(mov.date)}
                            {mov.referenceId ? ` · Ref: ${mov.referenceId}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p
                          className={`text-sm font-bold ${
                            isEntry ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isEntry ? '+' : '-'}
                          {mov.quantity}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {mov.previousStock} → {mov.newStock}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Sale Detail & Ticket Modals */}
      <SaleDetailModal
        open={Boolean(selectedSale)}
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
        onShowTicket={(s) => setTicketSale(s)}
        onCancelOrReturn={handleCancelOrReturnSale}
      />

      <SaleTicketModal
        open={Boolean(ticketSale)}
        sale={ticketSale}
        storeName={db.storeName}
        onClose={() => setTicketSale(null)}
      />
    </div>
  );
};
