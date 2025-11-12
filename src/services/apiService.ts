import type { CompanyDetails, Ledger, LedgerGroupMaster, Unit, StockGroup, StockItem, Voucher } from '../types';

const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5003';

class ApiService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    return response.json();
  }

  // Company Details
  async getCompanyDetails() {
    return this.request<CompanyDetails[]>('/api/company-details');
  }

  async saveCompanyDetails(data: CompanyDetails) {
    return this.request<{ success: boolean }>('/api/company-details', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Ledgers
  async getLedgers() {
    return this.request<Ledger[]>('/api/ledgers');
  }

  async saveLedger(data: Ledger) {
    return this.request<{ success: boolean }>('/api/ledgers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Ledger Groups
  async getLedgerGroups() {
    return this.request<LedgerGroupMaster[]>('/api/ledger-groups');
  }

  async saveLedgerGroup(data: LedgerGroupMaster) {
    return this.request<{ success: boolean }>('/api/ledger-groups', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Units
  async getUnits() {
    return this.request<Unit[]>('/api/units');
  }

  async saveUnit(data: Unit) {
    return this.request<{ success: boolean }>('/api/units', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Stock Groups
  async getStockGroups() {
    return this.request<StockGroup[]>('/api/stock-groups');
  }

  async saveStockGroup(data: StockGroup) {
    return this.request<{ success: boolean }>('/api/stock-groups', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Stock Items
  async getStockItems() {
    return this.request<StockItem[]>('/api/stock-items');
  }

  async saveStockItems(data: StockItem[]) {
    return this.request<{ success: boolean }>('/api/stock-items', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Vouchers
  async getVouchers() {
    return this.request<Voucher[]>('/api/vouchers');
  }

  async saveVouchers(data: Voucher[]) {
    return this.request<{ success: boolean }>('/api/vouchers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // AI Invoice Processing
  async extractInvoiceData(file: File, type?: string, save: boolean = true) {
    const formData = new FormData();
    formData.append('file', file);
    if (type) formData.append('type', type);
    formData.append('save', save.toString());

    const response = await fetch(`${API_BASE_URL}/api/invoice-extract`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Invoice extraction failed: ${response.statusText}`);
    }

    return response.json();
  }

  // AI Stock Item Processing
  async extractStockItemsFromFile(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/api/stock-extract`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Stock extraction failed: ${response.statusText}`);
    }

    return response.json();
  }

  // AI Agent
  async sendAgentMessage(message: string, useGrounding: boolean, contextData?: string): Promise<{ text: string; sources?: { uri: string; title: string }[] }> {
    return this.request('/api/agent/message', {
      method: 'POST',
      body: JSON.stringify({ message, useGrounding, contextData }),
    });
  }

  // Generate narration
  async generateNarration(voucherData: any) {
    const response = await this.request<{ narration: string }>('/api/generate-narration', {
      method: 'POST',
      body: JSON.stringify(voucherData),
    });
    return response.narration;
  }

  // Auth methods
  async login(username: string, password: string) {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Login failed' }));
      throw new Error(errorData.error || 'Login failed');
    }

    return response.json();
  }

  async register(userData: { username: string; companyName: string; email?: string; password: string; selectedPlan: string }) {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Registration failed' }));
      throw new Error(errorData.error || 'Registration failed');
    }

    return response.json();
  }

  // Health check
  async healthCheck() {
    return this.request<{ status: string; timestamp: string }>('/api/health');
  }
}

export const apiService = new ApiService();
