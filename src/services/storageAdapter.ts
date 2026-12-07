import { createInitialSeedDatabase } from '../data/seedData';
import { SCHEMA_VERSION, StoreDatabase } from '../types/store';

export const STORAGE_KEY = 'mi_tiendita_db_v1';

/**
 * Abstract persistence contract so the app can later migrate from
 * localStorage to a REST API, Cloud SQL, or Firebase backend without changing UI code.
 */
export interface StorageAdapter {
  load(): StoreDatabase;
  save(db: StoreDatabase): void;
  resetToDemo(): StoreDatabase;
}

function migrateDatabase(raw: Partial<StoreDatabase>): StoreDatabase {
  const base = createInitialSeedDatabase();
  return {
    schemaVersion: SCHEMA_VERSION,
    seeded: true,
    storeName: typeof raw.storeName === 'string' && raw.storeName.trim() ? raw.storeName : base.storeName,
    saleCounter: typeof raw.saleCounter === 'number' ? raw.saleCounter : 0,
    purchaseCounter: typeof raw.purchaseCounter === 'number' ? raw.purchaseCounter : 0,
    products: Array.isArray(raw.products) ? raw.products : base.products,
    inventoryMovements: Array.isArray(raw.inventoryMovements) ? raw.inventoryMovements : base.inventoryMovements,
    sales: Array.isArray(raw.sales) ? raw.sales : [],
    customers: Array.isArray(raw.customers) ? raw.customers : base.customers,
    customerMovements: Array.isArray(raw.customerMovements) ? raw.customerMovements : base.customerMovements,
    suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : base.suppliers,
    purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
    supplierMovements: Array.isArray(raw.supplierMovements) ? raw.supplierMovements : base.supplierMovements,
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  load(): StoreDatabase {
    try {
      const rawText = window.localStorage.getItem(STORAGE_KEY);
      if (!rawText) {
        const seeded = createInitialSeedDatabase();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(rawText) as Partial<StoreDatabase>;
      if (!parsed || typeof parsed !== 'object' || !parsed.seeded) {
        const seeded = createInitialSeedDatabase();
        this.save(seeded);
        return seeded;
      }
      if (parsed.schemaVersion !== SCHEMA_VERSION) {
        const migrated = migrateDatabase(parsed);
        this.save(migrated);
        return migrated;
      }
      return migrateDatabase(parsed);
    } catch {
      const fallback = createInitialSeedDatabase();
      try {
        this.save(fallback);
      } catch {
        // Ignore storage quota errors in restricted environments
      }
      return fallback;
    }
  }

  save(db: StoreDatabase): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? `No se pudo guardar en el almacenamiento local: ${error.message}`
          : 'No se pudo guardar la información en este navegador.'
      );
    }
  }

  resetToDemo(): StoreDatabase {
    const seeded = createInitialSeedDatabase();
    this.save(seeded);
    return seeded;
  }
}

export const storageAdapter: StorageAdapter = new LocalStorageAdapter();
