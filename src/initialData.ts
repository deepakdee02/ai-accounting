import type { Ledger, LedgerGroupMaster, Unit, StockItem, StockGroup } from './types';

export const initialLedgers: Ledger[] = [
  // Sundry Debtors
  { name: 'Customer A', group: 'Sundry Debtors', gstin: '22AAAAA0000A1Z5', state: 'Maharashtra' },
  { name: 'Customer B', group: 'Sundry Debtors', gstin: '33BBBBB0000B1Z5', state: 'Tamil Nadu' },
  { name: 'Customer C', group: 'Sundry Debtors', gstin: '29CCCCC0000C1Z5', state: 'Kerala' },

  // Sundry Creditors
  { name: 'Supplier A', group: 'Sundry Creditors', gstin: '22AAAAA0000A1Z5', state: 'Maharashtra' },
  { name: 'Supplier B', group: 'Sundry Creditors', gstin: '33BBBBB0000B1Z5', state: 'Tamil Nadu' },
  { name: 'Supplier C', group: 'Sundry Creditors', gstin: '29CCCCC0000C1Z5', state: 'Kerala' },

  // Bank Accounts
  { name: 'HDFC Bank', group: 'Bank Accounts' },
  { name: 'ICICI Bank', group: 'Bank Accounts' },
  { name: 'SBI Bank', group: 'Bank Accounts' },

  // Cash-in-Hand
  { name: 'Cash', group: 'Cash-in-Hand' },

  // Duties & Taxes
  { name: 'CGST', group: 'Duties & Taxes' },
  { name: 'SGST', group: 'Duties & Taxes' },
  { name: 'IGST', group: 'Duties & Taxes' },
  { name: 'Input GST', group: 'Duties & Taxes' },
  { name: 'Output GST', group: 'Duties & Taxes' },

  // Direct Expenses
  { name: 'Salary', group: 'Direct Expenses' },
  { name: 'Rent', group: 'Direct Expenses' },
  { name: 'Electricity', group: 'Direct Expenses' },

  // Sales Accounts
  { name: 'Sales', group: 'Sales Accounts' },
  { name: 'Sales Return', group: 'Sales Accounts' },

  // Purchase Accounts
  { name: 'Purchase', group: 'Purchase Accounts' },
  { name: 'Purchase Return', group: 'Purchase Accounts' },
];

export const initialLedgerGroups: LedgerGroupMaster[] = [
  { name: 'Primary', under: '' },
  { name: 'Advance Tax', under: 'Current Assets' },
  { name: 'Audit Fees', under: 'Indirect Expenses' },
  { name: 'Bad Debts', under: 'Indirect Expenses' },
  { name: 'Bank Accounts', under: 'Current Assets' },
  { name: 'Bank Charges', under: 'Indirect Expenses' },
  { name: 'Bank OD A/c', under: 'Loans (Liability)' },
  { name: 'Branch / Divisions', under: 'Primary' },
  { name: 'Capital Account', under: 'Primary' },
  { name: 'Carriage Inward', under: 'Direct Expenses' },
  { name: 'Carriage Outward', under: 'Indirect Expenses' },
  { name: 'Cash at Bank', under: 'Current Assets' },
  { name: 'Cash-in-Hand', under: 'Current Assets' },
  { name: 'Closing Stock', under: 'Current Assets' },
  { name: 'Commission Paid', under: 'Indirect Expenses' },
  { name: 'Commission Received', under: 'Indirect Incomes' },
  { name: 'Conveyance Expenses', under: 'Indirect Expenses' },
  { name: 'Current Assets', under: 'Primary' },
  { name: 'Current Liabilities', under: 'Primary' },
  { name: 'Depreciation', under: 'Indirect Expenses' },
  { name: 'Direct Expenses', under: 'Indirect Expenses' },
  { name: 'Direct Incomes', under: 'Indirect Incomes' },
  { name: 'Discount Allowed', under: 'Indirect Expenses' },
  { name: 'Discount Received', under: 'Indirect Incomes' },
  { name: 'Duties & Taxes', under: 'Current Liabilities' },
  { name: 'Electricity Charges', under: 'Indirect Expenses' },
  { name: 'Fixed Assets', under: 'Primary' },
  { name: 'Freight Inward', under: 'Direct Expenses' },
  { name: 'Freight Outward', under: 'Indirect Expenses' },
  { name: 'Furniture & Fixtures', under: 'Fixed Assets' },
  { name: 'Indirect Expenses', under: 'Primary' },
  { name: 'Indirect Incomes', under: 'Primary' },
  { name: 'Input CGST', under: 'Duties & Taxes' },
  { name: 'Input IGST', under: 'Duties & Taxes' },
  { name: 'Input SGST', under: 'Duties & Taxes' },
  { name: 'Insurance', under: 'Indirect Expenses' },
  { name: 'Interest Paid', under: 'Indirect Expenses' },
  { name: 'Interest Received', under: 'Indirect Incomes' },
  { name: 'Investments', under: 'Primary' },
  { name: 'Legal & Professional Fees', under: 'Indirect Expenses' },
  { name: 'Loan & Advances (Asset)', under: 'Current Assets' },
  { name: 'Loans (Liability)', under: 'Primary' },
  { name: 'Machinery & Equipment', under: 'Fixed Assets' },
  { name: 'Maintenance Expenses', under: 'Indirect Expenses' },
  { name: 'Misc. Expenses (ASSET)', under: 'Current Assets' },
  { name: 'Motor Car Expenses', under: 'Indirect Expenses' },
  { name: 'Office Expenses', under: 'Indirect Expenses' },
  { name: 'Opening Stock', under: 'Current Assets' },
  { name: 'Output CGST', under: 'Duties & Taxes' },
  { name: 'Output IGST', under: 'Duties & Taxes' },
  { name: 'Output SGST', under: 'Duties & Taxes' },
  { name: 'Packing & Forwarding', under: 'Indirect Expenses' },
  { name: 'Petty Cash', under: 'Current Assets' },
  { name: 'Postage & Courier', under: 'Indirect Expenses' },
  { name: 'Preliminary Expenses', under: 'Indirect Expenses' },
  { name: 'Printing & Stationery', under: 'Indirect Expenses' },
  { name: 'Professional Fees', under: 'Indirect Expenses' },
  { name: 'Provisions', under: 'Current Liabilities' },
  { name: 'Purchase Accounts', under: 'Indirect Expenses' },
  { name: 'Rent Paid', under: 'Indirect Expenses' },
  { name: 'Rent Received', under: 'Indirect Incomes' },
  { name: 'Repairs & Maintenance', under: 'Indirect Expenses' },
  { name: 'Reserves & Surplus', under: 'Primary' },
  { name: 'Round Off', under: 'Indirect Expenses' },
  { name: 'Salary', under: 'Direct Expenses' },
  { name: 'Salary & Wages', under: 'Direct Expenses' },
  { name: 'Secured Loans', under: 'Loans (Liability)' },
  { name: 'Security Deposits', under: 'Current Assets' },
  { name: 'Selling Expenses', under: 'Indirect Expenses' },
  { name: 'Staff Welfare', under: 'Indirect Expenses' },
  { name: 'Stationery', under: 'Indirect Expenses' },
  { name: 'Stock-in-Hand', under: 'Current Assets' },
  { name: 'Sundry Creditors', under: 'Current Liabilities' },
  { name: 'Sundry Debtors', under: 'Current Assets' },
  { name: 'Sundry Expenses', under: 'Indirect Expenses' },
  { name: 'Suspense A/c', under: 'Current Assets' },
  { name: 'TDS Payable', under: 'Current Liabilities' },
  { name: 'TDS Receivable', under: 'Current Assets' },
  { name: 'Telephone Expenses', under: 'Indirect Expenses' },
  { name: 'Trade Marks & Patents', under: 'Fixed Assets' },
  { name: 'Travelling Expenses', under: 'Indirect Expenses' },
  { name: 'Unsecured Loans', under: 'Loans (Liability)' },
  { name: 'Vehicle Expenses', under: 'Indirect Expenses' },
  { name: 'Wages', under: 'Direct Expenses' },
];

export const initialUnits: Unit[] = [
  { name: 'Nos' },
  { name: 'Kg' },
  { name: 'Ltr' },
  { name: 'Mtr' },
  { name: 'Box' },
  { name: 'Pack' },
  { name: 'Bottle' },
  { name: 'Piece' },
  { name: 'Dozen' },
  { name: 'Gram' },
  { name: 'Liter' },
  { name: 'Meter' },
];

export const initialStockGroups: StockGroup[] = [
  { name: 'Primary' },
  { name: 'Finished Goods' },
  { name: 'Raw Materials' },
  { name: 'Work-in-Progress' },
  { name: 'Consumables' },
  { name: 'Packing Materials' },
  { name: 'Spare Parts' },
];

export const initialStockItems: StockItem[] = [
  // Finished Goods
  { name: 'Product A', group: 'Finished Goods', unit: 'Nos', hsn: '123456', gstRate: 18 },
  { name: 'Product B', group: 'Finished Goods', unit: 'Kg', hsn: '234567', gstRate: 12 },
  { name: 'Product C', group: 'Finished Goods', unit: 'Ltr', hsn: '345678', gstRate: 18 },

  // Raw Materials
  { name: 'Raw Material A', group: 'Raw Materials', unit: 'Kg', hsn: '456789', gstRate: 18 },
  { name: 'Raw Material B', group: 'Raw Materials', unit: 'Ltr', hsn: '567890', gstRate: 12 },
  { name: 'Raw Material C', group: 'Raw Materials', unit: 'Mtr', hsn: '678901', gstRate: 18 },

  // Consumables
  { name: 'Stationery', group: 'Consumables', unit: 'Pack', hsn: '789012', gstRate: 18 },
  { name: 'Cleaning Supplies', group: 'Consumables', unit: 'Bottle', hsn: '890123', gstRate: 12 },
];
