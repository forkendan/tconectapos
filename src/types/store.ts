export const SCHEMA_VERSION = 1;

export type ProductCategory =
  | 'Bebidas'
  | 'Abarrotes'
  | 'Carnes'
  | 'Lácteos'
  | 'Limpieza'
  | 'Botanas'
  | 'Otros';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Bebidas',
  'Abarrotes',
  'Carnes',
  'Lácteos',
  'Limpieza',
  'Botanas',
  'Otros',
];

export const UNIT_OPTIONS = [
  'pieza',
  'kg',
  'g',
  'litro',
  'ml',
  'paquete',
  'botella',
  'caja',
  'bolsa',
  'lata',
] as const;

export type InventoryMovementType =
  | 'inventario_inicial'
  | 'entrada_compra'
  | 'salida_venta'
  | 'devolucion'
  | 'ajuste_positivo'
  | 'ajuste_negativo'
  | 'merma';

export interface ProductCostHistory {
  date: string;
  previousCost: number;
  newCost: number;
  reference: string;
}

export interface Product {
  id: string;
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
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  costHistory: ProductCostHistory[];
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  date: string;
  type: InventoryMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  unitCost?: number;
  concept: string;
  referenceId?: string;
}

export type SaleType = 'contado' | 'fiado';
export type ContadoPaymentMethod = 'efectivo' | 'transferencia' | 'otro';
export type SalePaymentMethod = ContadoPaymentMethod | 'fiado';
export type SaleStatus = 'completada' | 'cancelada' | 'devuelta';

export interface SaleItem {
  productId: string;
  productName: string;
  presentation?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  folio: string;
  date: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  estimatedProfit: number;
  saleType: SaleType;
  paymentMethod: SalePaymentMethod;
  amountReceived?: number;
  change?: number;
  customerId?: string;
  customerName?: string;
  status: SaleStatus;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface Customer {
  id: string;
  firstName: string;
  paternalLastName: string;
  maternalLastName: string;
  phone: string;
  cellPhone: string;
  email: string;
  guarantorName?: string;
  guarantorPhone?: string;
  balance: number;
  dueDate?: string;
  lastMovementAt?: string;
  createdAt: string;
  updatedAt: string;
  active: boolean;
}

export type CustomerMovementType =
  | 'credito'
  | 'venta_fiada'
  | 'pago'
  | 'devolucion'
  | 'ajuste';

export interface CustomerMovement {
  id: string;
  customerId: string;
  date: string;
  type: CustomerMovementType;
  amount: number;
  previousBalance: number;
  newBalance: number;
  dueDate?: string;
  concept: string;
  referenceId?: string;
}

export type VisitFrequency =
  | 'Semanal'
  | 'Quincenal'
  | 'Catorcenal'
  | 'Mensual'
  | 'Otro';

export const VISIT_FREQUENCIES: VisitFrequency[] = [
  'Semanal',
  'Quincenal',
  'Catorcenal',
  'Mensual',
  'Otro',
];

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  sellerName: string;
  visitFrequency: VisitFrequency;
  approxPurchaseAmount: number;
  lastVisitDate: string;
  nextVisitDate: string;
  notes: string;
  balance: number;
  lastPurchaseAt?: string;
  createdAt: string;
  updatedAt: string;
  active: boolean;
}

export type PurchasePaymentMethod = 'efectivo' | 'transferencia' | 'credito';

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface Purchase {
  id: string;
  folio: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseItem[];
  total: number;
  paymentMethod: PurchasePaymentMethod;
  amountPaid: number;
  pendingBalance: number;
  status: 'pagada' | 'parcial' | 'pendiente';
}

export interface SupplierMovement {
  id: string;
  supplierId: string;
  date: string;
  type: 'compra' | 'pago' | 'ajuste';
  amount: number;
  paymentMethod?: PurchasePaymentMethod;
  previousBalance: number;
  newBalance: number;
  concept: string;
  referenceId?: string;
}

export interface StoreDatabase {
  schemaVersion: number;
  seeded: boolean;
  storeName: string;
  saleCounter: number;
  purchaseCounter: number;
  products: Product[];
  inventoryMovements: InventoryMovement[];
  sales: Sale[];
  customers: Customer[];
  customerMovements: CustomerMovement[];
  suppliers: Supplier[];
  purchases: Purchase[];
  supplierMovements: SupplierMovement[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type AppModule =
  | 'home'
  | 'pos'
  | 'inventory'
  | 'fiados'
  | 'proveedores'
  | 'calculadora';
