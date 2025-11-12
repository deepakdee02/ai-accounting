// Frontend Database Service - uses IndexedDB for local storage
import type { CompanyDetails, Ledger, LedgerGroupMaster, Unit, StockGroup, StockItem, Voucher } from '../types';

let db: IDBDatabase | null = null;
const DB_NAME = 'AIAccountingDB';
const DB_VERSION = 1;

// Initialize IndexedDB
export const initDB = async (): Promise<void> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('IndexedDB error:', request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      db = request.result;
      console.log('✅ IndexedDB initialized successfully.');
      resolve();
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Create object stores if they don't exist
      if (!db.objectStoreNames.contains('companyDetails')) {
        db.createObjectStore('companyDetails', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('ledgers')) {
        db.createObjectStore('ledgers', { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('ledgerGroups')) {
        db.createObjectStore('ledgerGroups', { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('units')) {
        db.createObjectStore('units', { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('stockGroups')) {
        db.createObjectStore('stockGroups', { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('stockItems')) {
        db.createObjectStore('stockItems', { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('vouchers')) {
        db.createObjectStore('vouchers', { keyPath: 'id' });
      }
    };
  });
};

// Generic load function
export const loadData = async <T>(storeName: string): Promise<T[]> => {
  if (!db) await initDB();

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }

    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result as T[]);
    };

    request.onerror = () => {
      console.error(`Error loading ${storeName}:`, request.error);
      reject(request.error);
    };
  });
};

// Generic save function
export const saveData = async (storeName: string, data: any[]): Promise<void> => {
  if (!db) await initDB();

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }

    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);

    // Clear existing data
    const clearRequest = store.clear();

    clearRequest.onsuccess = () => {
      // Add new data
      let completed = 0;
      const total = data.length;

      if (total === 0) {
        resolve();
        return;
      }

      data.forEach(item => {
        const addRequest = store.add(item);
        addRequest.onsuccess = () => {
          completed++;
          if (completed === total) {
            resolve();
          }
        };
        addRequest.onerror = () => {
          console.error(`Error saving to ${storeName}:`, addRequest.error);
          reject(addRequest.error);
        };
      });
    };

    clearRequest.onerror = () => {
      console.error(`Error clearing ${storeName}:`, clearRequest.error);
      reject(clearRequest.error);
    };
  });
};

// Specific helper functions for common operations
export const saveCompanyDetails = async (details: CompanyDetails[]): Promise<void> => {
  return saveData('companyDetails', details);
};

export const loadCompanyDetails = async (): Promise<CompanyDetails[]> => {
  return loadData<CompanyDetails>('companyDetails');
};

export const saveLedgers = async (ledgers: Ledger[]): Promise<void> => {
  return saveData('ledgers', ledgers);
};

export const loadLedgers = async (): Promise<Ledger[]> => {
  return loadData<Ledger>('ledgers');
};

export const saveVouchers = async (vouchers: Voucher[]): Promise<void> => {
  return saveData('vouchers', vouchers);
};

export const loadVouchers = async (): Promise<Voucher[]> => {
  return loadData<Voucher>('vouchers');
};
