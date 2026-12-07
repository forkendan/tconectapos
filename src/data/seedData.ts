import {
  Customer,
  CustomerMovement,
  InventoryMovement,
  Product,
  SCHEMA_VERSION,
  StoreDatabase,
  Supplier,
  SupplierMovement,
} from '../types/store';
import { addDaysToDateStr, toLocalDateInput } from '../utils/format';

// Clean crisp SVG data URL for the 7th demo product (Huevo Blanco)
const HUEVO_SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none">
      <rect width="200" height="200" fill="#f1f5f9"/>
      <rect x="28" y="96" width="144" height="58" rx="14" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="3"/>
      <ellipse cx="64" cy="96" rx="22" ry="29" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <ellipse cx="100" cy="92" rx="22" ry="31" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <ellipse cx="136" cy="96" rx="22" ry="29" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <rect x="28" y="114" width="144" height="40" rx="10" fill="#d8dee9"/>
      <text x="100" y="139" font-family="sans-serif" font-size="13" font-weight="700" fill="#334155" text-anchor="middle">12 PIEZAS</text>
    </svg>`
  );

export function createInitialSeedDatabase(): StoreDatabase {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = toLocalDateInput(now);
  const daysAgoIso = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return d.toISOString();
  };

  const products: Product[] = [
    {
      id: 'prod_1',
      name: 'Refresco de Cola',
      barcode: '7501055300075',
      sku: 'BEB-001',
      purchasePrice: 13.5,
      salePrice: 19.0,
      stock: 36,
      minStock: 12,
      unit: 'botella',
      presentation: '600 ml',
      category: 'Bebidas',
      brand: 'Clásica',
      description: 'Refresco carbonatado sabor cola bien frío.',
      imageUrl: '/src/assets/images/prod_refresco_cola_1796684127888.jpg',
      active: true,
      createdAt: daysAgoIso(20),
      updatedAt: daysAgoIso(2),
      costHistory: [{ date: daysAgoIso(20), previousCost: 13.5, newCost: 13.5, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_2',
      name: 'Leche Entera',
      barcode: '7501020540321',
      sku: 'LAC-002',
      purchasePrice: 21.0,
      salePrice: 27.5,
      stock: 18,
      minStock: 10,
      unit: 'caja',
      presentation: '1 litro',
      category: 'Lácteos',
      brand: 'Del Valle',
      description: 'Leche entera ultrapasteurizada adicionada con vitaminas A y D.',
      imageUrl: '/src/assets/images/prod_leche_entera_1796684127151.jpg',
      active: true,
      createdAt: daysAgoIso(18),
      updatedAt: daysAgoIso(1),
      costHistory: [{ date: daysAgoIso(18), previousCost: 21.0, newCost: 21.0, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_3',
      name: 'Arroz Blanco Grano Largo',
      barcode: '7501003310214',
      sku: 'ABA-003',
      purchasePrice: 24.0,
      salePrice: 33.0,
      stock: 22,
      minStock: 8,
      unit: 'bolsa',
      presentation: '1 kg',
      category: 'Abarrotes',
      brand: 'Cosecha Real',
      description: 'Arroz súper extra grano largo limpio y seleccionado.',
      imageUrl: '/src/assets/images/prod_arroz_blanco_1796684128009.jpg',
      active: true,
      createdAt: daysAgoIso(16),
      updatedAt: daysAgoIso(3),
      costHistory: [{ date: daysAgoIso(16), previousCost: 24.0, newCost: 24.0, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_4',
      name: 'Detergente Líquido Azul',
      barcode: '7501006558102',
      sku: 'LIM-004',
      purchasePrice: 32.0,
      salePrice: 44.0,
      stock: 5,
      minStock: 6,
      unit: 'bolsa',
      presentation: '1 kg',
      category: 'Limpieza',
      brand: 'Azul Limpio',
      description: 'Detergente multiusos para ropa blanca y de color.',
      imageUrl: '/src/assets/images/prod_detergente_1796684126796.jpg',
      active: true,
      createdAt: daysAgoIso(15),
      updatedAt: daysAgoIso(2),
      costHistory: [{ date: daysAgoIso(15), previousCost: 32.0, newCost: 32.0, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_5',
      name: 'Papas Fritas Saladas',
      barcode: '7501011125409',
      sku: 'BOT-005',
      purchasePrice: 12.0,
      salePrice: 18.0,
      stock: 28,
      minStock: 10,
      unit: 'paquete',
      presentation: '142 g',
      category: 'Botanas',
      brand: 'Doradas',
      description: 'Papas fritas crujientes con toque de sal de mar.',
      imageUrl: '/src/assets/images/prod_papas_fritas_1796684127544.jpg',
      active: true,
      createdAt: daysAgoIso(14),
      updatedAt: daysAgoIso(1),
      costHistory: [{ date: daysAgoIso(14), previousCost: 12.0, newCost: 12.0, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_6',
      name: 'Pechuga de Pollo Fresca',
      barcode: '2001000450012',
      sku: 'CAR-006',
      purchasePrice: 98.0,
      salePrice: 128.0,
      stock: 4,
      minStock: 5,
      unit: 'charola',
      presentation: '1 kg',
      category: 'Carnes',
      brand: 'Granja Norte',
      description: 'Pechuga de pollo sin piel y sin hueso lista para cocinar.',
      imageUrl: '/src/assets/images/prod_pechuga_pollo_1796684127190.jpg',
      active: true,
      createdAt: daysAgoIso(10),
      updatedAt: daysAgoIso(1),
      costHistory: [{ date: daysAgoIso(10), previousCost: 98.0, newCost: 98.0, reference: 'Inventario inicial' }],
    },
    {
      id: 'prod_7',
      name: 'Huevo Blanco',
      barcode: '7501098200125',
      sku: 'OTR-007',
      purchasePrice: 34.0,
      salePrice: 45.0,
      stock: 15,
      minStock: 8,
      unit: 'paquete',
      presentation: '12 piezas',
      category: 'Otros',
      brand: 'San Juan',
      description: 'Docena de huevo blanco fresco de granja.',
      imageUrl: HUEVO_SVG_DATA_URL,
      active: true,
      createdAt: daysAgoIso(12),
      updatedAt: daysAgoIso(1),
      costHistory: [{ date: daysAgoIso(12), previousCost: 34.0, newCost: 34.0, reference: 'Inventario inicial' }],
    },
  ];

  const inventoryMovements: InventoryMovement[] = products.map((p, idx) => ({
    id: `mov_init_${idx + 1}`,
    productId: p.id,
    productName: p.name,
    date: p.createdAt,
    type: 'inventario_inicial',
    quantity: p.stock,
    previousStock: 0,
    newStock: p.stock,
    unitCost: p.purchasePrice,
    concept: 'Inventario inicial de apertura',
    referenceId: 'INIT',
  }));

  const rawCustomers: Array<{
    firstName: string;
    paternalLastName: string;
    maternalLastName: string;
    phone: string;
    cellPhone: string;
    email: string;
    guarantorName?: string;
    guarantorPhone?: string;
    balance: number;
    dueOffsetDays: number;
    concept: string;
  }> = [
    { firstName: 'María', paternalLastName: 'Hernández', maternalLastName: 'López', phone: '5512340101', cellPhone: '5541201101', email: 'maria.hernandez@correo.com', guarantorName: 'Rosa López', guarantorPhone: '5541209901', balance: 285.0, dueOffsetDays: -4, concept: 'Despensa semanal' },
    { firstName: 'José', paternalLastName: 'García', maternalLastName: 'Martínez', phone: '5512340102', cellPhone: '5541201102', email: 'jose.garcia@correo.com', balance: 140.0, dueOffsetDays: 5, concept: 'Fiado de abarrotes' },
    { firstName: 'Guadalupe', paternalLastName: 'Rodríguez', maternalLastName: 'Sánchez', phone: '5512340103', cellPhone: '5541201103', email: 'lupita.rdz@correo.com', guarantorName: 'Carlos Sánchez', guarantorPhone: '5541209903', balance: 420.5, dueOffsetDays: -2, concept: 'Surtido familiar' },
    { firstName: 'Juan', paternalLastName: 'Pérez', maternalLastName: 'Ramírez', phone: '5512340104', cellPhone: '5541201104', email: 'juan.perez@correo.com', balance: 0, dueOffsetDays: 7, concept: 'Cuenta liquidada' },
    { firstName: 'Carmen', paternalLastName: 'Flores', maternalLastName: 'Cruz', phone: '5512340105', cellPhone: '5541201105', email: 'carmen.flores@correo.com', balance: 195.0, dueOffsetDays: 3, concept: 'Lácteos y huevo' },
    { firstName: 'Roberto', paternalLastName: 'Gómez', maternalLastName: 'Morales', phone: '5512340106', cellPhone: '5541201106', email: 'roberto.gomez@correo.com', guarantorName: 'Laura Morales', guarantorPhone: '5541209906', balance: 510.0, dueOffsetDays: -7, concept: 'Crédito quincenal' },
    { firstName: 'Patricia', paternalLastName: 'Díaz', maternalLastName: 'Torres', phone: '5512340107', cellPhone: '5541201107', email: 'paty.diaz@correo.com', balance: 88.0, dueOffsetDays: 6, concept: 'Bebidas y botanas' },
    { firstName: 'Miguel', paternalLastName: 'Vázquez', maternalLastName: 'Reyes', phone: '5512340108', cellPhone: '5541201108', email: 'miguel.vazquez@correo.com', balance: 312.0, dueOffsetDays: -1, concept: 'Carnes y arroz' },
    { firstName: 'Laura', paternalLastName: 'Jiménez', maternalLastName: 'Castillo', phone: '5512340109', cellPhone: '5541201109', email: 'laura.jimenez@correo.com', balance: 0, dueOffsetDays: 10, concept: 'Sin saldo pendiente' },
    { firstName: 'Fernando', paternalLastName: 'Mendoza', maternalLastName: 'Ortiz', phone: '5512340110', cellPhone: '5541201110', email: 'fer.mendoza@correo.com', balance: 230.0, dueOffsetDays: 4, concept: 'Compra de limpieza' },
    { firstName: 'Verónica', paternalLastName: 'Ruiz', maternalLastName: 'Aguilar', phone: '5512340111', cellPhone: '5541201111', email: 'vero.ruiz@correo.com', guarantorName: 'Jorge Aguilar', guarantorPhone: '5541209911', balance: 165.0, dueOffsetDays: 2, concept: 'Despensa básica' },
    { firstName: 'Alejandro', paternalLastName: 'Moreno', maternalLastName: 'Gutiérrez', phone: '5512340112', cellPhone: '5541201112', email: 'alex.moreno@correo.com', balance: 375.0, dueOffsetDays: -5, concept: 'Fiado de fin de semana' },
    { firstName: 'Silvia', paternalLastName: 'Álvarez', maternalLastName: 'Romero', phone: '5512340113', cellPhone: '5541201113', email: 'silvia.alvarez@correo.com', balance: 92.0, dueOffsetDays: 8, concept: 'Leche y pan' },
    { firstName: 'Eduardo', paternalLastName: 'Castillo', maternalLastName: 'Navarro', phone: '5512340114', cellPhone: '5541201114', email: 'eduardo.castillo@correo.com', balance: 0, dueOffsetDays: 14, concept: 'Cuenta al corriente' },
    { firstName: 'Teresa', paternalLastName: 'Domínguez', maternalLastName: 'Vega', phone: '5512340115', cellPhone: '5541201115', email: 'tere.dominguez@correo.com', balance: 260.0, dueOffsetDays: 1, concept: 'Abarrotes varios' },
    { firstName: 'Francisco', paternalLastName: 'Ramos', maternalLastName: 'Herrera', phone: '5512340116', cellPhone: '5541201116', email: 'paco.ramos@correo.com', guarantorName: 'Elena Herrera', guarantorPhone: '5541209916', balance: 448.0, dueOffsetDays: -3, concept: 'Fiado mensual' },
    { firstName: 'Adriana', paternalLastName: 'Silva', maternalLastName: 'Medina', phone: '5512340117', cellPhone: '5541201117', email: 'adri.silva@correo.com', balance: 118.5, dueOffsetDays: 9, concept: 'Artículos de limpieza' },
    { firstName: 'Ricardo', paternalLastName: 'Castro', maternalLastName: 'Salazar', phone: '5512340118', cellPhone: '5541201118', email: 'ricardo.castro@correo.com', balance: 74.0, dueOffsetDays: 4, concept: 'Refrescos y botana' },
    { firstName: 'Mónica', paternalLastName: 'Ortega', maternalLastName: 'Delgado', phone: '5512340119', cellPhone: '5541201119', email: 'monica.ortega@correo.com', balance: 155.0, dueOffsetDays: 6, concept: 'Huevo y pollo' },
    { firstName: 'Héctor', paternalLastName: 'Ríos', maternalLastName: 'Campos', phone: '5512340120', cellPhone: '5541201120', email: 'hector.rios@correo.com', balance: 0, dueOffsetDays: 12, concept: 'Cuenta liquidada' },
  ];

  const customers: Customer[] = [];
  const customerMovements: CustomerMovement[] = [];

  rawCustomers.forEach((c, idx) => {
    const id = `cli_${idx + 1}`;
    const createdAt = daysAgoIso(25 - (idx % 10));
    const dueDate = c.balance > 0 ? addDaysToDateStr(todayStr, c.dueOffsetDays) : undefined;
    const lastMovementAt = c.balance > 0 ? daysAgoIso(Math.max(1, 6 - (idx % 5))) : daysAgoIso(10);

    customers.push({
      id,
      firstName: c.firstName,
      paternalLastName: c.paternalLastName,
      maternalLastName: c.maternalLastName,
      phone: c.phone,
      cellPhone: c.cellPhone,
      email: c.email,
      guarantorName: c.guarantorName,
      guarantorPhone: c.guarantorPhone,
      balance: c.balance,
      dueDate,
      lastMovementAt,
      createdAt,
      updatedAt: lastMovementAt,
      active: true,
    });

    if (c.balance > 0) {
      customerMovements.push({
        id: `cmov_init_${idx + 1}`,
        customerId: id,
        date: lastMovementAt,
        type: 'credito',
        amount: c.balance,
        previousBalance: 0,
        newBalance: c.balance,
        dueDate,
        concept: c.concept,
        referenceId: `CRED-${String(idx + 1).padStart(3, '0')}`,
      });
    }
  });

  const rawSuppliers: Array<{
    name: string;
    phone: string;
    sellerName: string;
    visitFrequency: Supplier['visitFrequency'];
    approxPurchaseAmount: number;
    lastOffsetDays: number;
    nextOffsetDays: number;
    balance: number;
    notes: string;
  }> = [
    { name: 'Distribuidora Central de Bebidas', phone: '5580012001', sellerName: 'Luis Mendoza', visitFrequency: 'Semanal', approxPurchaseAmount: 1850, lastOffsetDays: -4, nextOffsetDays: 3, balance: 920, notes: 'Entrega lunes y jueves por la mañana.' },
    { name: 'Lácteos del Valle S.A.', phone: '5580012002', sellerName: 'Ana Beltrán', visitFrequency: 'Semanal', approxPurchaseAmount: 1200, lastOffsetDays: -3, nextOffsetDays: 4, balance: 450, notes: 'Revisar fecha de caducidad en entregas.' },
    { name: 'Abarrotes Mayoristas La Palma', phone: '5580012003', sellerName: 'Jorge Salazar', visitFrequency: 'Quincenal', approxPurchaseAmount: 3400, lastOffsetDays: -10, nextOffsetDays: 5, balance: 1480, notes: 'Descuento del 3% pagando de contado.' },
    { name: 'Productos de Limpieza El Brillante', phone: '5580012004', sellerName: 'Claudia Reyes', visitFrequency: 'Catorcenal', approxPurchaseAmount: 950, lastOffsetDays: -9, nextOffsetDays: 5, balance: 0, notes: 'Pedido mínimo de $700.' },
    { name: 'Botanas y Frituras del Centro', phone: '5580012005', sellerName: 'Raúl Paredes', visitFrequency: 'Semanal', approxPurchaseAmount: 780, lastOffsetDays: -5, nextOffsetDays: 2, balance: 310, notes: 'Cambio de producto próximo a caducar.' },
    { name: 'Avícola y Carnes Granja Norte', phone: '5580012006', sellerName: 'Pedro Guzmán', visitFrequency: 'Semanal', approxPurchaseAmount: 2100, lastOffsetDays: -2, nextOffsetDays: 5, balance: 680, notes: 'Entregas en hielera antes de las 9:00 AM.' },
    { name: 'Empacadora y Básicos San Juan', phone: '5580012007', sellerName: 'Sofía Navarro', visitFrequency: 'Mensual', approxPurchaseAmount: 1600, lastOffsetDays: -18, nextOffsetDays: 12, balance: 0, notes: 'Acepta transferencia bancaria.' },
  ];

  const suppliers: Supplier[] = [];
  const supplierMovements: SupplierMovement[] = [];

  rawSuppliers.forEach((s, idx) => {
    const id = `prov_${idx + 1}`;
    const lastVisitDate = addDaysToDateStr(todayStr, s.lastOffsetDays);
    const nextVisitDate = addDaysToDateStr(todayStr, s.nextOffsetDays);
    const lastPurchaseAt = daysAgoIso(Math.abs(s.lastOffsetDays));

    suppliers.push({
      id,
      name: s.name,
      phone: s.phone,
      sellerName: s.sellerName,
      visitFrequency: s.visitFrequency,
      approxPurchaseAmount: s.approxPurchaseAmount,
      lastVisitDate,
      nextVisitDate,
      notes: s.notes,
      balance: s.balance,
      lastPurchaseAt,
      createdAt: daysAgoIso(30),
      updatedAt: lastPurchaseAt,
      active: true,
    });

    if (s.balance > 0) {
      supplierMovements.push({
        id: `smov_init_${idx + 1}`,
        supplierId: id,
        date: lastPurchaseAt,
        type: 'compra',
        amount: s.balance,
        paymentMethod: 'credito',
        previousBalance: 0,
        newBalance: s.balance,
        concept: 'Saldo pendiente de surtido anterior',
        referenceId: `C-INIT-${idx + 1}`,
      });
    }
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    seeded: true,
    storeName: 'Mi Tiendita',
    saleCounter: 0,
    purchaseCounter: 0,
    products,
    inventoryMovements,
    sales: [],
    customers,
    customerMovements,
    suppliers,
    purchases: [],
    supplierMovements,
  };
}
