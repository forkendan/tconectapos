import {
  ContadoPaymentMethod,
  Customer,
  CustomerMovement,
  InventoryMovement,
  InventoryMovementType,
  Product,
  ProductCategory,
  Purchase,
  PurchaseItem,
  PurchasePaymentMethod,
  Sale,
  SaleItem,
  SaleType,
  SCHEMA_VERSION,
  StoreDatabase,
  Supplier,
  SupplierMovement,
  VisitFrequency,
} from '../types/store';
import {
  addDaysToDateStr,
  generateId,
  getCustomerFullName,
  isSameLocalDay,
  roundMoney,
  toLocalDateInput,
} from '../utils/format';
import { storageAdapter } from './storageAdapter';

export interface DashboardSummary {
  todaySalesTotal: number;
  todaySalesCount: number;
  pendingReceivables: number;
  pendingPayables: number;
  activeProductsCount: number;
  lowStockCount: number;
}

export interface ProductInput {
  name: string;
  barcode?: string;
  sku?: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  unit: string;
  presentation: string;
  category: ProductCategory;
  brand: string;
  description?: string;
  imageUrl?: string;
  active: boolean;
}

export interface InventoryAdjustmentInput {
  productId: string;
  type: 'entrada_compra' | 'ajuste_positivo' | 'ajuste_negativo' | 'merma';
  quantity: number;
  unitCost?: number;
  concept: string;
}

export interface RegisterSaleInput {
  items: Array<{ productId: string; quantity: number }>;
  discount?: number;
  saleType: SaleType;
  contadoMethod?: ContadoPaymentMethod;
  amountReceived?: number;
  customerId?: string;
}

export interface CustomerInput {
  firstName: string;
  paternalLastName: string;
  maternalLastName: string;
  phone: string;
  cellPhone: string;
  email: string;
  guarantorName?: string;
  guarantorPhone?: string;
}

export interface CreditInput {
  customerId: string;
  amount: number;
  creditDate: string;
  dueDate: string;
  concept: string;
}

export interface CustomerPaymentInput {
  customerId: string;
  amount: number;
  concept?: string;
}

export interface SupplierInput {
  name: string;
  phone: string;
  sellerName: string;
  visitFrequency: VisitFrequency;
  approxPurchaseAmount: number;
  lastVisitDate: string;
  notes: string;
}

export interface PurchaseNewProductLine {
  mode: 'new';
  name: string;
  category: ProductCategory;
  unit: string;
  presentation: string;
  brand: string;
  salePrice: number;
  minStock: number;
  quantity: number;
  unitCost: number;
}

export interface PurchaseExistingProductLine {
  mode: 'existing';
  productId: string;
  quantity: number;
  unitCost: number;
}

export type PurchaseLineInput = PurchaseExistingProductLine | PurchaseNewProductLine;

export interface RegisterPurchaseInput {
  supplierId: string;
  date: string;
  paymentMethod: PurchasePaymentMethod;
  amountPaid: number;
  lines: PurchaseLineInput[];
}

export interface SupplierPaymentInput {
  supplierId: string;
  amount: number;
  date: string;
  paymentMethod: PurchasePaymentMethod;
  concept?: string;
}

function cloneDb(db: StoreDatabase): StoreDatabase {
  return JSON.parse(JSON.stringify(db)) as StoreDatabase;
}

function computeNextVisitDate(lastVisitDate: string, frequency: VisitFrequency): string {
  const daysMap: Record<VisitFrequency, number> = {
    Semanal: 7,
    Quincenal: 15,
    Catorcenal: 14,
    Mensual: 30,
    Otro: 7,
  };
  return addDaysToDateStr(lastVisitDate || toLocalDateInput(), daysMap[frequency] ?? 7);
}

export const storeService = {
  loadDatabase(): StoreDatabase {
    return storageAdapter.load();
  },

  resetDemoData(): StoreDatabase {
    return storageAdapter.resetToDemo();
  },

  updateStoreName(db: StoreDatabase, storeName: string): StoreDatabase {
    const trimmed = storeName.trim();
    if (!trimmed) throw new Error('El nombre de la tienda no puede estar vacío.');
    const next = cloneDb(db);
    next.storeName = trimmed;
    storageAdapter.save(next);
    return next;
  },

  getDashboardSummary(db: StoreDatabase): DashboardSummary {
    const now = new Date();
    const validSalesToday = db.sales.filter(
      (s) => s.status === 'completada' && isSameLocalDay(s.date, now)
    );
    const todaySalesTotal = roundMoney(
      validSalesToday.reduce((acc, s) => acc + s.total, 0)
    );
    const pendingReceivables = roundMoney(
      db.customers
        .filter((c) => c.active)
        .reduce((acc, c) => acc + Math.max(0, c.balance), 0)
    );
    const pendingPayables = roundMoney(
      db.suppliers
        .filter((s) => s.active)
        .reduce((acc, s) => acc + Math.max(0, s.balance), 0)
    );
    const activeProducts = db.products.filter((p) => !p.deletedAt && p.active);
    const visibleProducts = db.products.filter((p) => !p.deletedAt);
    const lowStockCount = visibleProducts.filter(
      (p) => p.active && p.stock <= p.minStock
    ).length;

    return {
      todaySalesTotal,
      todaySalesCount: validSalesToday.length,
      pendingReceivables,
      pendingPayables,
      activeProductsCount: activeProducts.length,
      lowStockCount,
    };
  },

  // ------------------ PRODUCTS & INVENTORY ------------------

  createProduct(db: StoreDatabase, input: ProductInput): { db: StoreDatabase; product: Product } {
    const name = input.name.trim();
    if (!name) throw new Error('El nombre del producto es obligatorio.');
    if (input.purchasePrice < 0 || input.salePrice < 0) {
      throw new Error('Los precios deben ser iguales o mayores a 0.');
    }
    if (input.stock < 0 || input.minStock < 0) {
      throw new Error('Las existencias y el stock mínimo no pueden ser negativos.');
    }

    const next = cloneDb(db);
    const nowIso = new Date().toISOString();
    const product: Product = {
      id: generateId('prod'),
      name,
      barcode: input.barcode?.trim() || undefined,
      sku: input.sku?.trim() || undefined,
      purchasePrice: roundMoney(input.purchasePrice),
      salePrice: roundMoney(input.salePrice),
      stock: roundMoney(input.stock),
      minStock: roundMoney(input.minStock),
      unit: input.unit.trim() || 'pieza',
      presentation: input.presentation.trim() || '1 pieza',
      category: input.category,
      brand: input.brand.trim() || 'Genérico',
      description: input.description?.trim() || undefined,
      imageUrl: input.imageUrl?.trim() || undefined,
      active: input.active,
      createdAt: nowIso,
      updatedAt: nowIso,
      costHistory: [
        {
          date: nowIso,
          previousCost: roundMoney(input.purchasePrice),
          newCost: roundMoney(input.purchasePrice),
          reference: 'Registro inicial',
        },
      ],
    };

    next.products.unshift(product);

    if (product.stock > 0) {
      const mov: InventoryMovement = {
        id: generateId('mov'),
        productId: product.id,
        productName: product.name,
        date: nowIso,
        type: 'inventario_inicial',
        quantity: product.stock,
        previousStock: 0,
        newStock: product.stock,
        unitCost: product.purchasePrice,
        concept: 'Inventario inicial al registrar producto',
        referenceId: product.id,
      };
      next.inventoryMovements.unshift(mov);
    }

    storageAdapter.save(next);
    return { db: next, product };
  },

  updateProduct(db: StoreDatabase, productId: string, input: ProductInput): { db: StoreDatabase; product: Product } {
    const name = input.name.trim();
    if (!name) throw new Error('El nombre del producto es obligatorio.');
    if (input.purchasePrice < 0 || input.salePrice < 0) {
      throw new Error('Los precios deben ser iguales o mayores a 0.');
    }
    if (input.stock < 0 || input.minStock < 0) {
      throw new Error('Las existencias y el stock mínimo no pueden ser negativos.');
    }

    const next = cloneDb(db);
    const idx = next.products.findIndex((p) => p.id === productId && !p.deletedAt);
    if (idx === -1) throw new Error('Producto no encontrado.');

    const prev = next.products[idx];
    const nowIso = new Date().toISOString();
    const newPurchasePrice = roundMoney(input.purchasePrice);
    const newStock = roundMoney(input.stock);

    const costHistory = [...(prev.costHistory || [])];
    if (newPurchasePrice !== prev.purchasePrice) {
      costHistory.unshift({
        date: nowIso,
        previousCost: prev.purchasePrice,
        newCost: newPurchasePrice,
        reference: 'Edición manual de producto',
      });
    }

    const updated: Product = {
      ...prev,
      name,
      barcode: input.barcode?.trim() || undefined,
      sku: input.sku?.trim() || undefined,
      purchasePrice: newPurchasePrice,
      salePrice: roundMoney(input.salePrice),
      stock: newStock,
      minStock: roundMoney(input.minStock),
      unit: input.unit.trim() || 'pieza',
      presentation: input.presentation.trim() || '1 pieza',
      category: input.category,
      brand: input.brand.trim() || 'Genérico',
      description: input.description?.trim() || undefined,
      imageUrl: input.imageUrl?.trim() || undefined,
      active: input.active,
      updatedAt: nowIso,
      costHistory,
    };

    next.products[idx] = updated;

    // Log movement if stock was edited directly
    const stockDiff = roundMoney(newStock - prev.stock);
    if (stockDiff !== 0) {
      const movType: InventoryMovementType =
        stockDiff > 0 ? 'ajuste_positivo' : 'ajuste_negativo';
      next.inventoryMovements.unshift({
        id: generateId('mov'),
        productId: updated.id,
        productName: updated.name,
        date: nowIso,
        type: movType,
        quantity: Math.abs(stockDiff),
        previousStock: prev.stock,
        newStock,
        unitCost: newPurchasePrice,
        concept: 'Actualización directa en edición de producto',
        referenceId: updated.id,
      });
    }

    storageAdapter.save(next);
    return { db: next, product: updated };
  },

  adjustInventory(db: StoreDatabase, input: InventoryAdjustmentInput): StoreDatabase {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new Error('La cantidad debe ser mayor a 0.');
    }
    const concept = input.concept.trim();
    if (!concept) {
      throw new Error('Ingresa el concepto del movimiento.');
    }

    const next = cloneDb(db);
    const idx = next.products.findIndex((p) => p.id === input.productId && !p.deletedAt);
    if (idx === -1) throw new Error('Producto no encontrado.');

    const product = next.products[idx];
    const isAddition =
      input.type === 'entrada_compra' || input.type === 'ajuste_positivo';
    const delta = isAddition ? input.quantity : -input.quantity;
    const newStock = roundMoney(product.stock + delta);

    if (newStock < 0) {
      throw new Error(
        `No hay existencias suficientes. Stock actual: ${product.stock} ${product.unit}.`
      );
    }

    const nowIso = new Date().toISOString();
    const costHistory = [...(product.costHistory || [])];
    let updatedCost = product.purchasePrice;

    if (
      input.type === 'entrada_compra' &&
      input.unitCost !== undefined &&
      Number.isFinite(input.unitCost) &&
      input.unitCost >= 0 &&
      roundMoney(input.unitCost) !== product.purchasePrice
    ) {
      updatedCost = roundMoney(input.unitCost);
      costHistory.unshift({
        date: nowIso,
        previousCost: product.purchasePrice,
        newCost: updatedCost,
        reference: concept,
      });
    }

    const previousStock = product.stock;
    next.products[idx] = {
      ...product,
      stock: newStock,
      purchasePrice: updatedCost,
      costHistory,
      updatedAt: nowIso,
    };

    next.inventoryMovements.unshift({
      id: generateId('mov'),
      productId: product.id,
      productName: product.name,
      date: nowIso,
      type: input.type,
      quantity: roundMoney(input.quantity),
      previousStock,
      newStock,
      unitCost: input.unitCost !== undefined ? roundMoney(input.unitCost) : product.purchasePrice,
      concept,
      referenceId: generateId('AJU'),
    });

    storageAdapter.save(next);
    return next;
  },

  // ------------------ CENTRALIZED SALES (POS) ------------------

  registerSale(db: StoreDatabase, input: RegisterSaleInput): { db: StoreDatabase; sale: Sale } {
    if (!input.items.length) {
      throw new Error('El carrito está vacío. Agrega al menos un producto.');
    }

    const next = cloneDb(db);
    const nowIso = new Date().toISOString();

    // Validate all products & stock upfront before mutating anything
    const saleItems: SaleItem[] = [];
    let subtotal = 0;
    let totalCost = 0;

    for (const reqItem of input.items) {
      if (!Number.isFinite(reqItem.quantity) || reqItem.quantity <= 0) {
        throw new Error('Cantidad inválida en el carrito.');
      }
      const pIdx = next.products.findIndex((p) => p.id === reqItem.productId && !p.deletedAt);
      if (pIdx === -1) {
        throw new Error('Uno de los productos del carrito ya no existe.');
      }
      const prod = next.products[pIdx];
      if (!prod.active) {
        throw new Error(`El producto "${prod.name}" está inactivo y no se puede vender.`);
      }
      if (prod.stock < reqItem.quantity) {
        throw new Error(
          `Stock insuficiente para "${prod.name}". Disponible: ${prod.stock} ${prod.unit}.`
        );
      }

      const itemSubtotal = roundMoney(prod.salePrice * reqItem.quantity);
      subtotal = roundMoney(subtotal + itemSubtotal);
      totalCost = roundMoney(totalCost + prod.purchasePrice * reqItem.quantity);

      saleItems.push({
        productId: prod.id,
        productName: prod.name,
        presentation: prod.presentation,
        unit: prod.unit,
        quantity: roundMoney(reqItem.quantity),
        unitPrice: prod.salePrice,
        unitCost: prod.purchasePrice,
        subtotal: itemSubtotal,
      });
    }

    const discount = roundMoney(Math.max(0, input.discount ?? 0));
    if (discount > subtotal) {
      throw new Error('El descuento no puede ser mayor al subtotal de la venta.');
    }

    const total = roundMoney(subtotal - discount);
    const estimatedProfit = roundMoney(total - totalCost);

    let paymentMethod: Sale['paymentMethod'] = 'efectivo';
    let amountReceived: number | undefined;
    let change: number | undefined;
    let customerId: string | undefined;
    let customerName: string | undefined;

    if (input.saleType === 'contado') {
      paymentMethod = input.contadoMethod ?? 'efectivo';
      if (paymentMethod === 'efectivo') {
        const received = roundMoney(input.amountReceived ?? total);
        if (received < total) {
          throw new Error('El monto recibido en efectivo es menor al total a pagar.');
        }
        amountReceived = received;
        change = roundMoney(received - total);
      }
    } else {
      paymentMethod = 'fiado';
      if (!input.customerId) {
        throw new Error('Selecciona un cliente para registrar la venta fiada.');
      }
      const cIdx = next.customers.findIndex((c) => c.id === input.customerId && c.active);
      if (cIdx === -1) {
        throw new Error('El cliente seleccionado no fue encontrado.');
      }
      const customer = next.customers[cIdx];
      customerId = customer.id;
      customerName = getCustomerFullName(customer);
    }

    const nextCounter = (next.saleCounter || 0) + 1;
    const folio = `V-${String(nextCounter).padStart(4, '0')}`;
    const saleId = generateId('sale');

    // Apply stock deductions and inventory movements
    for (const sItem of saleItems) {
      const pIdx = next.products.findIndex((p) => p.id === sItem.productId);
      const prod = next.products[pIdx];
      const previousStock = prod.stock;
      const newStock = roundMoney(previousStock - sItem.quantity);
      if (newStock < 0) {
        throw new Error(`Inventario negativo detectado en "${prod.name}".`);
      }
      next.products[pIdx] = {
        ...prod,
        stock: newStock,
        updatedAt: nowIso,
      };
      next.inventoryMovements.unshift({
        id: generateId('mov'),
        productId: prod.id,
        productName: prod.name,
        date: nowIso,
        type: 'salida_venta',
        quantity: sItem.quantity,
        previousStock,
        newStock,
        unitCost: prod.purchasePrice,
        concept: `Venta ${folio}${customerName ? ` (${customerName})` : ''}`,
        referenceId: folio,
      });
    }

    // If fiado, charge customer account
    if (input.saleType === 'fiado' && customerId) {
      const cIdx = next.customers.findIndex((c) => c.id === customerId);
      const customer = next.customers[cIdx];
      const previousBalance = customer.balance;
      const newBalance = roundMoney(previousBalance + total);
      const defaultDueDate =
        customer.dueDate && customer.balance > 0
          ? customer.dueDate
          : addDaysToDateStr(toLocalDateInput(), 15);

      next.customers[cIdx] = {
        ...customer,
        balance: newBalance,
        dueDate: defaultDueDate,
        lastMovementAt: nowIso,
        updatedAt: nowIso,
      };

      next.customerMovements.unshift({
        id: generateId('cmov'),
        customerId: customer.id,
        date: nowIso,
        type: 'venta_fiada',
        amount: total,
        previousBalance,
        newBalance,
        dueDate: defaultDueDate,
        concept: `Compra fiada · Folio ${folio}`,
        referenceId: folio,
      });
    }

    const sale: Sale = {
      id: saleId,
      folio,
      date: nowIso,
      items: saleItems,
      subtotal,
      discount,
      total,
      estimatedProfit,
      saleType: input.saleType,
      paymentMethod,
      amountReceived,
      change,
      customerId,
      customerName,
      status: 'completada',
    };

    next.saleCounter = nextCounter;
    next.sales.unshift(sale);

    storageAdapter.save(next);
    return { db: next, sale };
  },

  cancelOrReturnSale(
    db: StoreDatabase,
    saleId: string,
    mode: 'cancelada' | 'devuelta',
    reason: string
  ): StoreDatabase {
    const next = cloneDb(db);
    const sIdx = next.sales.findIndex((s) => s.id === saleId);
    if (sIdx === -1) throw new Error('Venta no encontrada.');
    const sale = next.sales[sIdx];
    if (sale.status !== 'completada') {
      throw new Error('Esta venta ya fue cancelada o devuelta anteriormente.');
    }

    const nowIso = new Date().toISOString();
    const label = mode === 'cancelada' ? 'Cancelación' : 'Devolución';

    // Reverse inventory
    for (const item of sale.items) {
      const pIdx = next.products.findIndex((p) => p.id === item.productId);
      if (pIdx !== -1) {
        const prod = next.products[pIdx];
        const previousStock = prod.stock;
        const newStock = roundMoney(previousStock + item.quantity);
        next.products[pIdx] = {
          ...prod,
          stock: newStock,
          updatedAt: nowIso,
        };
        next.inventoryMovements.unshift({
          id: generateId('mov'),
          productId: prod.id,
          productName: prod.name,
          date: nowIso,
          type: 'devolucion',
          quantity: item.quantity,
          previousStock,
          newStock,
          unitCost: item.unitCost,
          concept: `${label} de venta ${sale.folio}${reason ? `: ${reason}` : ''}`,
          referenceId: sale.folio,
        });
      }
    }

    // Reverse customer debt if fiado
    if (sale.saleType === 'fiado' && sale.customerId) {
      const cIdx = next.customers.findIndex((c) => c.id === sale.customerId);
      if (cIdx !== -1) {
        const customer = next.customers[cIdx];
        const previousBalance = customer.balance;
        const deduction = Math.min(previousBalance, sale.total);
        const newBalance = roundMoney(Math.max(0, previousBalance - deduction));

        next.customers[cIdx] = {
          ...customer,
          balance: newBalance,
          dueDate: newBalance === 0 ? undefined : customer.dueDate,
          lastMovementAt: nowIso,
          updatedAt: nowIso,
        };

        next.customerMovements.unshift({
          id: generateId('cmov'),
          customerId: customer.id,
          date: nowIso,
          type: 'devolucion',
          amount: deduction,
          previousBalance,
          newBalance,
          concept: `${label} de venta fiada · Folio ${sale.folio}`,
          referenceId: sale.folio,
        });
      }
    }

    next.sales[sIdx] = {
      ...sale,
      status: mode,
      cancelledAt: nowIso,
      cancelReason: reason.trim() || `${label} registrada por el tendero`,
    };

    storageAdapter.save(next);
    return next;
  },

  // ------------------ FIADOS / CUSTOMERS ------------------

  createCustomer(db: StoreDatabase, input: CustomerInput): { db: StoreDatabase; customer: Customer } {
    if (!input.firstName.trim() || !input.paternalLastName.trim()) {
      throw new Error('Nombre y apellido paterno son obligatorios.');
    }
    if (!input.cellPhone.trim() && !input.phone.trim()) {
      throw new Error('Ingresa al menos un número de teléfono o celular.');
    }

    const next = cloneDb(db);
    const nowIso = new Date().toISOString();
    const customer: Customer = {
      id: generateId('cli'),
      firstName: input.firstName.trim(),
      paternalLastName: input.paternalLastName.trim(),
      maternalLastName: input.maternalLastName.trim(),
      phone: input.phone.trim(),
      cellPhone: input.cellPhone.trim(),
      email: input.email.trim(),
      guarantorName: input.guarantorName?.trim() || undefined,
      guarantorPhone: input.guarantorPhone?.trim() || undefined,
      balance: 0,
      dueDate: undefined,
      lastMovementAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      active: true,
    };

    next.customers.unshift(customer);
    storageAdapter.save(next);
    return { db: next, customer };
  },

  updateCustomer(db: StoreDatabase, customerId: string, input: CustomerInput): StoreDatabase {
    if (!input.firstName.trim() || !input.paternalLastName.trim()) {
      throw new Error('Nombre y apellido paterno son obligatorios.');
    }
    const next = cloneDb(db);
    const idx = next.customers.findIndex((c) => c.id === customerId);
    if (idx === -1) throw new Error('Cliente no encontrado.');

    next.customers[idx] = {
      ...next.customers[idx],
      firstName: input.firstName.trim(),
      paternalLastName: input.paternalLastName.trim(),
      maternalLastName: input.maternalLastName.trim(),
      phone: input.phone.trim(),
      cellPhone: input.cellPhone.trim(),
      email: input.email.trim(),
      guarantorName: input.guarantorName?.trim() || undefined,
      guarantorPhone: input.guarantorPhone?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    storageAdapter.save(next);
    return next;
  },

  registerCustomerCredit(db: StoreDatabase, input: CreditInput): StoreDatabase {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('El monto del crédito debe ser mayor a 0.');
    }
    if (!input.dueDate) {
      throw new Error('Selecciona la fecha de vencimiento.');
    }
    if (!input.concept.trim()) {
      throw new Error('Ingresa una descripción o concepto.');
    }

    const next = cloneDb(db);
    const idx = next.customers.findIndex((c) => c.id === input.customerId);
    if (idx === -1) throw new Error('Cliente no encontrado.');

    const customer = next.customers[idx];
    const nowIso = new Date().toISOString();
    const amount = roundMoney(input.amount);
    const previousBalance = customer.balance;
    const newBalance = roundMoney(previousBalance + amount);

    next.customers[idx] = {
      ...customer,
      balance: newBalance,
      dueDate: input.dueDate,
      lastMovementAt: nowIso,
      updatedAt: nowIso,
    };

    next.customerMovements.unshift({
      id: generateId('cmov'),
      customerId: customer.id,
      date: input.creditDate ? `${input.creditDate}T12:00:00.000Z` : nowIso,
      type: 'credito',
      amount,
      previousBalance,
      newBalance,
      dueDate: input.dueDate,
      concept: input.concept.trim(),
      referenceId: generateId('CRED'),
    });

    storageAdapter.save(next);
    return next;
  },

  registerCustomerPayment(db: StoreDatabase, input: CustomerPaymentInput): StoreDatabase {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('El monto del pago debe ser mayor a 0.');
    }

    const next = cloneDb(db);
    const idx = next.customers.findIndex((c) => c.id === input.customerId);
    if (idx === -1) throw new Error('Cliente no encontrado.');

    const customer = next.customers[idx];
    const amount = roundMoney(input.amount);
    if (amount > customer.balance) {
      throw new Error(
        `El pago (${amount.toFixed(2)}) no puede ser mayor al saldo pendiente (${customer.balance.toFixed(2)}).`
      );
    }

    const nowIso = new Date().toISOString();
    const previousBalance = customer.balance;
    const newBalance = roundMoney(previousBalance - amount);

    next.customers[idx] = {
      ...customer,
      balance: newBalance,
      dueDate: newBalance === 0 ? undefined : customer.dueDate,
      lastMovementAt: nowIso,
      updatedAt: nowIso,
    };

    next.customerMovements.unshift({
      id: generateId('cmov'),
      customerId: customer.id,
      date: nowIso,
      type: 'pago',
      amount,
      previousBalance,
      newBalance,
      concept: input.concept?.trim() || 'Abono a cuenta',
      referenceId: generateId('PAG'),
    });

    storageAdapter.save(next);
    return next;
  },

  // ------------------ SUPPLIERS & PURCHASES ------------------

  createSupplier(db: StoreDatabase, input: SupplierInput): { db: StoreDatabase; supplier: Supplier } {
    if (!input.name.trim()) throw new Error('El nombre del proveedor es obligatorio.');
    if (!input.phone.trim()) throw new Error('El teléfono del proveedor es obligatorio.');

    const next = cloneDb(db);
    const nowIso = new Date().toISOString();
    const lastVisit = input.lastVisitDate || toLocalDateInput();
    const nextVisit = computeNextVisitDate(lastVisit, input.visitFrequency);

    const supplier: Supplier = {
      id: generateId('prov'),
      name: input.name.trim(),
      phone: input.phone.trim(),
      sellerName: input.sellerName.trim() || 'Vendedor asignado',
      visitFrequency: input.visitFrequency,
      approxPurchaseAmount: roundMoney(Math.max(0, input.approxPurchaseAmount || 0)),
      lastVisitDate: lastVisit,
      nextVisitDate: nextVisit,
      notes: input.notes.trim(),
      balance: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      active: true,
    };

    next.suppliers.unshift(supplier);
    storageAdapter.save(next);
    return { db: next, supplier };
  },

  updateSupplier(db: StoreDatabase, supplierId: string, input: SupplierInput): StoreDatabase {
    if (!input.name.trim()) throw new Error('El nombre del proveedor es obligatorio.');
    const next = cloneDb(db);
    const idx = next.suppliers.findIndex((s) => s.id === supplierId);
    if (idx === -1) throw new Error('Proveedor no encontrado.');

    const lastVisit = input.lastVisitDate || next.suppliers[idx].lastVisitDate;
    next.suppliers[idx] = {
      ...next.suppliers[idx],
      name: input.name.trim(),
      phone: input.phone.trim(),
      sellerName: input.sellerName.trim(),
      visitFrequency: input.visitFrequency,
      approxPurchaseAmount: roundMoney(Math.max(0, input.approxPurchaseAmount || 0)),
      lastVisitDate: lastVisit,
      nextVisitDate: computeNextVisitDate(lastVisit, input.visitFrequency),
      notes: input.notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    storageAdapter.save(next);
    return next;
  },

  registerPurchase(db: StoreDatabase, input: RegisterPurchaseInput): { db: StoreDatabase; purchase: Purchase } {
    if (!input.lines.length) {
      throw new Error('Agrega al menos un producto a la compra.');
    }

    const next = cloneDb(db);
    const supIdx = next.suppliers.findIndex((s) => s.id === input.supplierId);
    if (supIdx === -1) throw new Error('Proveedor no encontrado.');

    const supplier = next.suppliers[supIdx];
    const nowIso = new Date().toISOString();
    const nextCounter = (next.purchaseCounter || 0) + 1;
    const folio = `C-${String(nextCounter).padStart(4, '0')}`;

    const purchaseItems: PurchaseItem[] = [];
    let total = 0;

    for (const line of input.lines) {
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        throw new Error('Todas las cantidades deben ser mayores a 0.');
      }
      if (!Number.isFinite(line.unitCost) || line.unitCost < 0) {
        throw new Error('El costo unitario no puede ser negativo.');
      }

      const unitCost = roundMoney(line.unitCost);
      const qty = roundMoney(line.quantity);
      const subtotal = roundMoney(unitCost * qty);
      total = roundMoney(total + subtotal);

      if (line.mode === 'existing') {
        const pIdx = next.products.findIndex((p) => p.id === line.productId && !p.deletedAt);
        if (pIdx === -1) throw new Error('Producto de compra no encontrado.');
        const prod = next.products[pIdx];
        const previousStock = prod.stock;
        const newStock = roundMoney(previousStock + qty);

        const costHistory = [...(prod.costHistory || [])];
        if (unitCost !== prod.purchasePrice) {
          costHistory.unshift({
            date: nowIso,
            previousCost: prod.purchasePrice,
            newCost: unitCost,
            reference: `Compra ${folio} · ${supplier.name}`,
          });
        }

        next.products[pIdx] = {
          ...prod,
          stock: newStock,
          purchasePrice: unitCost,
          costHistory,
          updatedAt: nowIso,
        };

        next.inventoryMovements.unshift({
          id: generateId('mov'),
          productId: prod.id,
          productName: prod.name,
          date: nowIso,
          type: 'entrada_compra',
          quantity: qty,
          previousStock,
          newStock,
          unitCost,
          concept: `Compra ${folio} a ${supplier.name}`,
          referenceId: folio,
        });

        purchaseItems.push({
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitCost,
          subtotal,
        });
      } else {
        if (!line.name.trim()) throw new Error('Ingresa el nombre del nuevo producto.');
        if (line.salePrice < 0) throw new Error('El precio de venta no puede ser negativo.');

        const newProd: Product = {
          id: generateId('prod'),
          name: line.name.trim(),
          purchasePrice: unitCost,
          salePrice: roundMoney(line.salePrice),
          stock: qty,
          minStock: roundMoney(Math.max(0, line.minStock || 5)),
          unit: line.unit || 'pieza',
          presentation: line.presentation.trim() || '1 pieza',
          category: line.category,
          brand: line.brand.trim() || supplier.name,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
          costHistory: [
            {
              date: nowIso,
              previousCost: unitCost,
              newCost: unitCost,
              reference: `Compra ${folio} · ${supplier.name}`,
            },
          ],
        };

        next.products.unshift(newProd);
        next.inventoryMovements.unshift({
          id: generateId('mov'),
          productId: newProd.id,
          productName: newProd.name,
          date: nowIso,
          type: 'entrada_compra',
          quantity: qty,
          previousStock: 0,
          newStock: qty,
          unitCost,
          concept: `Compra inicial ${folio} a ${supplier.name}`,
          referenceId: folio,
        });

        purchaseItems.push({
          productId: newProd.id,
          productName: newProd.name,
          quantity: qty,
          unitCost,
          subtotal,
        });
      }
    }

    const amountPaid = roundMoney(Math.max(0, input.amountPaid));
    if (amountPaid > total) {
      throw new Error('El monto pagado no puede ser mayor al total de la compra.');
    }
    const pendingBalance = roundMoney(total - amountPaid);
    const status: Purchase['status'] =
      pendingBalance === 0 ? 'pagada' : amountPaid > 0 ? 'parcial' : 'pendiente';

    const purchase: Purchase = {
      id: generateId('comp'),
      folio,
      supplierId: supplier.id,
      supplierName: supplier.name,
      date: input.date ? `${input.date}T12:00:00.000Z` : nowIso,
      items: purchaseItems,
      total,
      paymentMethod: input.paymentMethod,
      amountPaid,
      pendingBalance,
      status,
    };

    const previousSupBalance = supplier.balance;
    const newSupBalance = roundMoney(previousSupBalance + pendingBalance);
    const visitDate = input.date || toLocalDateInput();

    next.suppliers[supIdx] = {
      ...supplier,
      balance: newSupBalance,
      lastPurchaseAt: nowIso,
      lastVisitDate: visitDate,
      nextVisitDate: computeNextVisitDate(visitDate, supplier.visitFrequency),
      updatedAt: nowIso,
    };

    next.supplierMovements.unshift({
      id: generateId('smov'),
      supplierId: supplier.id,
      date: nowIso,
      type: 'compra',
      amount: total,
      paymentMethod: input.paymentMethod,
      previousBalance: previousSupBalance,
      newBalance: newSupBalance,
      concept: `Compra ${folio} (Pagado: $${amountPaid.toFixed(2)}, Pendiente: $${pendingBalance.toFixed(2)})`,
      referenceId: folio,
    });

    if (amountPaid > 0 && pendingBalance > 0) {
      next.supplierMovements.unshift({
        id: generateId('smov'),
        supplierId: supplier.id,
        date: nowIso,
        type: 'pago',
        amount: amountPaid,
        paymentMethod: input.paymentMethod,
        previousBalance: roundMoney(previousSupBalance + total),
        newBalance: newSupBalance,
        concept: `Abono inicial en compra ${folio}`,
        referenceId: folio,
      });
    }

    next.purchaseCounter = nextCounter;
    next.purchases.unshift(purchase);

    storageAdapter.save(next);
    return { db: next, purchase };
  },

  registerSupplierPayment(db: StoreDatabase, input: SupplierPaymentInput): StoreDatabase {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('El monto del pago debe ser mayor a 0.');
    }

    const next = cloneDb(db);
    const idx = next.suppliers.findIndex((s) => s.id === input.supplierId);
    if (idx === -1) throw new Error('Proveedor no encontrado.');

    const supplier = next.suppliers[idx];
    const amount = roundMoney(input.amount);
    if (amount > supplier.balance) {
      throw new Error(
        `El pago (${amount.toFixed(2)}) no puede ser mayor al saldo pendiente (${supplier.balance.toFixed(2)}).`
      );
    }

    const nowIso = new Date().toISOString();
    const previousBalance = supplier.balance;
    const newBalance = roundMoney(previousBalance - amount);

    next.suppliers[idx] = {
      ...supplier,
      balance: newBalance,
      updatedAt: nowIso,
    };

    next.supplierMovements.unshift({
      id: generateId('smov'),
      supplierId: supplier.id,
      date: input.date ? `${input.date}T12:00:00.000Z` : nowIso,
      type: 'pago',
      amount,
      paymentMethod: input.paymentMethod,
      previousBalance,
      newBalance,
      concept: input.concept?.trim() || 'Pago a proveedor',
      referenceId: generateId('PPAG'),
    });

    storageAdapter.save(next);
    return next;
  },

  // ------------------ EXPORT / IMPORT BACKUP ------------------

  exportJSON(db: StoreDatabase): string {
    return JSON.stringify(db, null, 2);
  },

  importJSON(rawJson: string): StoreDatabase {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error('El archivo JSON no tiene un formato válido.');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Estructura de respaldo inválida.');
    }

    const candidate = parsed as Partial<StoreDatabase>;
    if (
      !Array.isArray(candidate.products) ||
      !Array.isArray(candidate.customers) ||
      !Array.isArray(candidate.suppliers)
    ) {
      throw new Error(
        'El respaldo JSON no contiene las colecciones requeridas (productos, clientes, proveedores).'
      );
    }

    const restored: StoreDatabase = {
      schemaVersion: SCHEMA_VERSION,
      seeded: true,
      storeName: candidate.storeName || 'Mi Tiendita',
      saleCounter: typeof candidate.saleCounter === 'number' ? candidate.saleCounter : candidate.sales?.length ?? 0,
      purchaseCounter:
        typeof candidate.purchaseCounter === 'number'
          ? candidate.purchaseCounter
          : candidate.purchases?.length ?? 0,
      products: candidate.products,
      inventoryMovements: Array.isArray(candidate.inventoryMovements) ? candidate.inventoryMovements : [],
      sales: Array.isArray(candidate.sales) ? candidate.sales : [],
      customers: candidate.customers,
      customerMovements: Array.isArray(candidate.customerMovements) ? candidate.customerMovements : [],
      suppliers: candidate.suppliers,
      purchases: Array.isArray(candidate.purchases) ? candidate.purchases : [],
      supplierMovements: Array.isArray(candidate.supplierMovements) ? candidate.supplierMovements : [],
    };

    storageAdapter.save(restored);
    return restored;
  },

  exportCSV(db: StoreDatabase, target: 'productos' | 'ventas' | 'fiados' | 'proveedores'): string {
    const escape = (val: string | number | boolean | undefined) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    if (target === 'productos') {
      const headers = ['ID', 'Nombre', 'Categoría', 'Marca', 'Presentación', 'Unidad', 'Precio Compra', 'Precio Venta', 'Existencias', 'Stock Mínimo', 'Activo', 'Código Barras', 'SKU'];
      const rows = db.products.map((p) =>
        [p.id, p.name, p.category, p.brand, p.presentation, p.unit, p.purchasePrice, p.salePrice, p.stock, p.minStock, p.active ? 'Sí' : 'No', p.barcode ?? '', p.sku ?? '']
          .map(escape)
          .join(',')
      );
      return [headers.join(','), ...rows].join('\n');
    }

    if (target === 'ventas') {
      const headers = ['Folio', 'Fecha', 'Estado', 'Tipo', 'Método Pago', 'Cliente', 'Subtotal', 'Descuento', 'Total', 'Utilidad Estimada', 'Productos'];
      const rows = db.sales.map((s) =>
        [
          s.folio,
          s.date,
          s.status,
          s.saleType,
          s.paymentMethod,
          s.customerName ?? 'Público general',
          s.subtotal,
          s.discount,
          s.total,
          s.estimatedProfit,
          s.items.map((i) => `${i.quantity}x ${i.productName}`).join(' | '),
        ]
          .map(escape)
          .join(',')
      );
      return [headers.join(','), ...rows].join('\n');
    }

    if (target === 'fiados') {
      const headers = ['ID', 'Nombre Completo', 'Teléfono', 'Celular', 'Email', 'Saldo Pendiente', 'Vencimiento', 'Último Movimiento', 'Aval'];
      const rows = db.customers.map((c) =>
        [
          c.id,
          getCustomerFullName(c),
          c.phone,
          c.cellPhone,
          c.email,
          c.balance,
          c.dueDate ?? '',
          c.lastMovementAt ?? '',
          c.guarantorName ?? '',
        ]
          .map(escape)
          .join(',')
      );
      return [headers.join(','), ...rows].join('\n');
    }

    const headers = ['ID', 'Nombre', 'Teléfono', 'Vendedor', 'Frecuencia Visita', 'Última Visita', 'Próxima Visita', 'Saldo Pendiente', 'Notas'];
    const rows = db.suppliers.map((s) =>
      [
        s.id,
        s.name,
        s.phone,
        s.sellerName,
        s.visitFrequency,
        s.lastVisitDate,
        s.nextVisitDate,
        s.balance,
        s.notes,
      ]
        .map(escape)
        .join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  },
};
