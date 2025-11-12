import mysql from "mysql2/promise";
import type {
  Voucher,
  SalesPurchaseVoucher,
  PaymentReceiptVoucher,
  ContraVoucher,
  JournalVoucher,
  VoucherItem,
  JournalEntry,
  LedgerGroupMaster,
  Ledger,
} from "../types";

let connection: mysql.Connection | null = null;

export const initDB = async (): Promise<boolean> => {
  try {
    const dbName = process.env.DB_NAME || "ai_accounting";

    // First, connect without specifying a database to create it if needed
    const tempConnection = await mysql.createConnection({
      host: process.env.DB_HOST || "localhost",
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "password",
      port: parseInt(process.env.DB_PORT || "3306"),
    });

    // Create database if it doesn't exist
    await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await tempConnection.end();

    // Now connect to the specific database
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || "localhost",
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "password",
      database: dbName,
      port: parseInt(process.env.DB_PORT || "3306"),
    });

    console.log("MySQL database connected successfully");

    // Create tables if they don't exist
    await createTablesIfNotExist();

    // Create default admin user if it doesn't exist
    await createDefaultAdminUser();

    return true;
  } catch (error) {
    console.error("MySQL connection error:", error);
    return false;
  }
};

const createTablesIfNotExist = async (): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  const schema = `
    -- Users table for authentication
    CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        company_name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        password VARCHAR(255) NOT NULL,
        selected_plan VARCHAR(50) NOT NULL,
        logo_path VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_username (username)
    );

    -- Company Details table
    CREATE TABLE IF NOT EXISTS company_details (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        address TEXT,
        gstin VARCHAR(15),
        state VARCHAR(100)
    );

    -- Company Information table for company details and configuration
    CREATE TABLE IF NOT EXISTS company_information (
        id INT AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(100) NOT NULL UNIQUE,
        setting_value TEXT,
        setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
        category VARCHAR(50) DEFAULT 'general',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_setting_key (setting_key),
        INDEX idx_category (category)
    );

    -- Company Informations table (comprehensive company details)
    CREATE TABLE IF NOT EXISTS company_informations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_name VARCHAR(255) NOT NULL,
        address_line1 VARCHAR(255),
        address_line2 VARCHAR(255),
        city VARCHAR(100),
        state VARCHAR(100),
        pincode VARCHAR(10),
        country VARCHAR(100) DEFAULT 'India',
        phone VARCHAR(15),
        mobile VARCHAR(15),
        email VARCHAR(255),
        website VARCHAR(255),
        gstin VARCHAR(15),
        pan VARCHAR(10),
        cin VARCHAR(21),
        tan VARCHAR(10),
        business_type ENUM('Proprietorship', 'Partnership', 'Private Limited', 'Public Limited', 'LLP', 'Others'),
        industry_type VARCHAR(100),
        financial_year_start DATE,
        financial_year_end DATE,
        logo_path VARCHAR(500),
        signature_path VARCHAR(500),
        bank_name VARCHAR(255),
        bank_account_no VARCHAR(20),
        bank_ifsc VARCHAR(11),
        bank_branch VARCHAR(255),
        voucher_numbering JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_company_name (company_name),
        INDEX idx_gstin (gstin),
        INDEX idx_pan (pan)
    );

    -- Masters table (consolidated for ledgers and ledger groups)
    CREATE TABLE IF NOT EXISTS masters (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type ENUM('LedgerGroup', 'Ledger') NOT NULL,
        name VARCHAR(255) NOT NULL,
        under VARCHAR(255), -- For ledger groups: parent group, for ledgers: group name
        gstin VARCHAR(15), -- Only for ledgers
        registration_type ENUM('Registered', 'Unregistered', 'Composition'), -- Only for ledgers
        state VARCHAR(100), -- Only for ledgers
        UNIQUE KEY unique_name_type (name, type)
    );

    -- Inventory table (consolidated for units, stock groups, and stock items)
    CREATE TABLE IF NOT EXISTS inventory (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type ENUM('Unit', 'StockGroup', 'StockItem') NOT NULL,
        name VARCHAR(255) NOT NULL,
        -- For StockItem specific fields
        \`group\` VARCHAR(255), -- Stock group name
        unit VARCHAR(100), -- Unit name
        hsn VARCHAR(10), -- HSN code
        gst_rate DECIMAL(5,2), -- GST rate
        quantity DECIMAL(10,2) DEFAULT 0, -- Current quantity
        UNIQUE KEY unique_name_type (name, type)
    );

    -- Vouchers table (base table for all voucher types)
    CREATE TABLE IF NOT EXISTS vouchers (
        id VARCHAR(50) PRIMARY KEY,
        type ENUM('Purchase', 'Sales', 'Payment', 'Receipt', 'Contra', 'Journal') NOT NULL,
        date DATE NOT NULL,
        narration TEXT,
        -- Sales/Purchase specific fields
        is_inter_state BOOLEAN DEFAULT FALSE,
        invoice_no VARCHAR(100),
        party VARCHAR(255),
        total_taxable_amount DECIMAL(15,2) DEFAULT 0,
        total_cgst DECIMAL(15,2) DEFAULT 0,
        total_sgst DECIMAL(15,2) DEFAULT 0,
        total_igst DECIMAL(15,2) DEFAULT 0,
        total DECIMAL(15,2) DEFAULT 0,
        -- Payment/Receipt specific fields
        account VARCHAR(255),
        amount DECIMAL(15,2) DEFAULT 0,
        -- Contra specific fields
        from_account VARCHAR(255),
        to_account VARCHAR(255),
        -- Journal specific fields
        total_debit DECIMAL(15,2) DEFAULT 0,
        total_credit DECIMAL(15,2) DEFAULT 0
    );

    -- Journal Entries table (for Journal vouchers)
    CREATE TABLE IF NOT EXISTS journal_entries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        voucher_id VARCHAR(50) NOT NULL,
        ledger VARCHAR(255) NOT NULL,
        debit DECIMAL(15,2) DEFAULT 0,
        credit DECIMAL(15,2) DEFAULT 0,
        FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE
    );

    -- Indexes for better performance
    CREATE INDEX idx_vouchers_date ON vouchers(date);
    CREATE INDEX idx_vouchers_type ON vouchers(type);
    CREATE INDEX idx_journal_entries_voucher_id ON journal_entries(voucher_id);
  `;

  // Execute each statement separately
  const statements = schema.split(";").filter((stmt) => stmt.trim().length > 0);
  for (const statement of statements) {
    if (statement.trim()) {
      try {
        await connection.execute(statement);
      } catch (error: any) {
        // Ignore duplicate key/index errors as tables/indexes might already exist
        if (
          error.code !== "ER_DUP_KEYNAME" &&
          error.code !== "ER_TABLE_EXISTS_ERROR"
        ) {
          throw error;
        }
      }
    }
  }

  // Add logo_path column to users table if it doesn't exist
  try {
    await connection.execute(`
      ALTER TABLE users
      ADD COLUMN logo_path VARCHAR(500)
    `);
    console.log("Added logo_path column to users table");
  } catch (error: any) {
    // Ignore if column already exists
    if (error.code === "ER_DUP_FIELDNAME") {
      console.log("logo_path column already exists");
    } else {
      console.warn("Could not add logo_path column:", error.message);
    }
  }
};

const createDefaultAdminUser = async (): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Check if admin user already exists
    const [rows] = await connection.execute(
      "SELECT id FROM users WHERE username = ?",
      ['admin']
    );

    if ((rows as any[]).length === 0) {
      // Create default admin user
      await connection.execute(
        "INSERT INTO users (username, company_name, email, password, selected_plan) VALUES (?, ?, ?, ?, ?)",
        ['admin', 'AI-Accounting Admin', 'admin@ai-accounting.com', '12345', 'Enterprise']
      );
      console.log("Default admin user created: username='admin', password='12345'");
    }
  } catch (error) {
    console.error("Error creating default admin user:", error);
    // Don't throw error to prevent server startup failure
  }
};

export const saveData = async <T>(
  tableName: string,
  data: T[]
): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    if (tableName === "vouchers") {
      await saveVouchers(data as Voucher[]);
    } else {
      // Clear existing data
      await connection.execute(`DELETE FROM ${tableName}`);

      // Insert new data
      if (data.length > 0) {
        const properties = Object.keys(data[0] as any);
        // Map camelCase properties to snake_case columns
        const columnMappings: { [key: string]: string } = {
          registrationType: 'registration_type',
          gstRate: 'gst_rate',
        };
        const columns = properties.map(prop => columnMappings[prop] || prop);
        const escapedColumns = columns.map((col) => `\`${col}\``); // Escape column names
        const placeholders = columns.map(() => "?").join(", ");
        const sql = `INSERT INTO ${tableName} (${escapedColumns.join(
          ", "
        )}) VALUES (${placeholders})`;

        for (const item of data) {
          const values = properties.map((prop) => (item as any)[prop]);
          await connection.execute(sql, values);
        }
      }
    }
  } catch (error) {
    console.error(`Error saving to ${tableName}:`, error);
    throw error;
  }
};

export const saveLedgerGroupsToMasters = async (ledgerGroups: LedgerGroupMaster[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Clear existing ledger groups from masters table
    await connection.execute("DELETE FROM masters WHERE type = 'LedgerGroup'");

    // Insert ledger groups into masters table
    for (const group of ledgerGroups) {
      await connection.execute(
        "INSERT INTO masters (type, name, under) VALUES (?, ?, ?)",
        ['LedgerGroup', group.name, group.under]
      );
    }

    console.log(`Saved ${ledgerGroups.length} ledger groups to masters table`);
  } catch (error) {
    console.error("Error saving ledger groups to masters:", error);
    throw error;
  }
};

export const saveLedgersToMasters = async (ledgers: Ledger[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Clear existing ledgers from masters table
    await connection.execute("DELETE FROM masters WHERE type = 'Ledger'");

    // Insert ledgers into masters table
    for (const ledger of ledgers) {
      await connection.execute(
        "INSERT INTO masters (type, name, under, gstin, registration_type, state) VALUES (?, ?, ?, ?, ?, ?)",
        ['Ledger', ledger.name, ledger.group, ledger.gstin, ledger.registrationType, ledger.state]
      );
    }

    console.log(`Saved ${ledgers.length} ledgers to masters table`);
  } catch (error) {
    console.error("Error saving ledgers to masters:", error);
    throw error;
  }
};

export const saveUnitsToInventory = async (units: { name: string }[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Clear existing units from inventory table
    await connection.execute("DELETE FROM inventory WHERE type = 'Unit'");

    // Insert units into inventory table
    for (const unit of units) {
      await connection.execute(
        "INSERT INTO inventory (type, name) VALUES (?, ?)",
        ['Unit', unit.name]
      );
    }

    console.log(`Saved ${units.length} units to inventory table`);
  } catch (error) {
    console.error("Error saving units to inventory:", error);
    throw error;
  }
};

export const saveStockGroupsToInventory = async (stockGroups: { name: string }[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Clear existing stock groups from inventory table
    await connection.execute("DELETE FROM inventory WHERE type = 'StockGroup'");

    // Insert stock groups into inventory table
    for (const group of stockGroups) {
      await connection.execute(
        "INSERT INTO inventory (type, name) VALUES (?, ?)",
        ['StockGroup', group.name]
      );
    }

    console.log(`Saved ${stockGroups.length} stock groups to inventory table`);
  } catch (error) {
    console.error("Error saving stock groups to inventory:", error);
    throw error;
  }
};

export const saveStockItemsToInventory = async (stockItems: { name: string; group: string; unit: string; hsn?: string; gstRate?: number; quantity?: number }[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Clear existing stock items from inventory table
    await connection.execute("DELETE FROM inventory WHERE type = 'StockItem'");

    // Insert stock items into inventory table
    for (const item of stockItems) {
      await connection.execute(
        "INSERT INTO inventory (type, name, `group`, unit, hsn, gst_rate, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ['StockItem', item.name, item.group, item.unit, item.hsn || null, item.gstRate || 0, item.quantity || 0]
      );
    }

    console.log(`Saved ${stockItems.length} stock items to inventory table`);
  } catch (error) {
    console.error("Error saving stock items to inventory:", error);
    throw error;
  }
};

export const saveSingleVoucher = async (voucher: Voucher): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  // Validate and ensure voucher has required properties
  if (!voucher) throw new Error("Voucher object is required");

  // Auto-generate ID if missing
  if (!voucher.id) {
    voucher.id = new Date().toISOString() + Math.random();
    console.log(`Auto-generated ID for voucher: ${voucher.id}`);
  }

  if (!voucher.type) throw new Error("Voucher must have a type");
  if (!voucher.date) throw new Error("Voucher must have a date");

  // Check for duplicates to prevent saving the same voucher twice
  try {
    // First, check if this voucher would be a duplicate of any existing Purchase voucher
    // If it would be a duplicate of a Purchase voucher, don't save it regardless of type
    if (voucher.type !== 'Purchase') {
      let purchaseDuplicateQuery = '';
      let purchaseDuplicateValues: any[] = [];

      if (voucher.type === 'Sales') {
        const spVoucher = voucher as SalesPurchaseVoucher;
        purchaseDuplicateQuery = `
          SELECT id FROM vouchers
          WHERE type = 'Purchase' AND invoice_no = ? AND party = ? AND date = ? AND total = ?
          LIMIT 1
        `;
        purchaseDuplicateValues = [
          spVoucher.invoiceNo || null,
          spVoucher.party || null,
          voucher.date,
          spVoucher.total || 0
        ];
      } else if (voucher.type === 'Payment' || voucher.type === 'Receipt') {
        // For Payment/Receipt, we can't directly compare to Purchase vouchers
        // since they have different fields, so skip this check
      } else if (voucher.type === 'Contra') {
        // For Contra, we can't directly compare to Purchase vouchers
        // since they have different fields, so skip this check
      } else if (voucher.type === 'Journal') {
        // For Journal, we can't directly compare to Purchase vouchers
        // since they have different fields, so skip this check
      }

      if (purchaseDuplicateQuery && purchaseDuplicateValues.length > 0) {
        const [purchaseDuplicateRows] = await connection.execute(purchaseDuplicateQuery, purchaseDuplicateValues);
        if ((purchaseDuplicateRows as any[]).length > 0) {
          console.log(`Purchase duplicate detected, skipping save for voucher: ${voucher.id}`);
          return; // Skip saving duplicate of Purchase voucher
        }
      }
    }

    // Then, check for duplicates within the same voucher type
    let duplicateCheckQuery = '';
    let duplicateCheckValues: any[] = [];

    if (voucher.type === 'Purchase' || voucher.type === 'Sales') {
      const spVoucher = voucher as SalesPurchaseVoucher;
      duplicateCheckQuery = `
        SELECT id FROM vouchers
        WHERE type = ? AND invoice_no = ? AND party = ? AND date = ? AND total = ?
        LIMIT 1
      `;
      duplicateCheckValues = [
        voucher.type,
        spVoucher.invoiceNo || null,
        spVoucher.party || null,
        voucher.date,
        spVoucher.total || 0
      ];
    } else if (voucher.type === 'Payment' || voucher.type === 'Receipt') {
      const prVoucher = voucher as PaymentReceiptVoucher;
      duplicateCheckQuery = `
        SELECT id FROM vouchers
        WHERE type = ? AND account = ? AND party = ? AND date = ? AND amount = ?
        LIMIT 1
      `;
      duplicateCheckValues = [
        voucher.type,
        prVoucher.account || null,
        prVoucher.party || null,
        voucher.date,
        prVoucher.amount || 0
      ];
    } else if (voucher.type === 'Contra') {
      const cVoucher = voucher as ContraVoucher;
      duplicateCheckQuery = `
        SELECT id FROM vouchers
        WHERE type = ? AND from_account = ? AND to_account = ? AND date = ? AND amount = ?
        LIMIT 1
      `;
      duplicateCheckValues = [
        voucher.type,
        cVoucher.fromAccount || null,
        cVoucher.toAccount || null,
        voucher.date,
        cVoucher.amount || 0
      ];
    } else if (voucher.type === 'Journal') {
      // For journal, check total_debit and total_credit
      const jVoucher = voucher as JournalVoucher;
      duplicateCheckQuery = `
        SELECT id FROM vouchers
        WHERE type = ? AND date = ? AND total_debit = ? AND total_credit = ?
        LIMIT 1
      `;
      duplicateCheckValues = [
        voucher.type,
        voucher.date,
        jVoucher.totalDebit || 0,
        jVoucher.totalCredit || 0
      ];
    }

    if (duplicateCheckQuery) {
      const [duplicateRows] = await connection.execute(duplicateCheckQuery, duplicateCheckValues);
      if ((duplicateRows as any[]).length > 0) {
        console.log(`Duplicate voucher detected, skipping save for voucher: ${voucher.id}`);
        return; // Skip saving duplicate
      }
    }
  } catch (error) {
    console.warn('Error checking for duplicates:', error);
    // Continue with save if duplicate check fails
  }

  // Removed noisy debug log: 'Saving single voucher'

  try {
    // ✅ Fix: Convert various date formats → MySQL-compatible date (YYYY-MM-DD)
    let formattedDate = voucher.date;
    if (typeof voucher.date === "string") {
      // Handle different date formats from Gemini AI
      if (voucher.date.includes('T')) {
        // ISO format: '2024-01-06T18:30:00.000Z' → '2024-01-06'
        formattedDate = voucher.date.split("T")[0];
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(voucher.date)) {
        // Already in YYYY-MM-DD format
        formattedDate = voucher.date;
      } else {
        // Handle DD-MMM-YY format like '26-Aug-24' → '2024-08-26'
        try {
          const date = new Date(voucher.date);
          if (!isNaN(date.getTime())) {
            formattedDate = date.toISOString().split('T')[0];
          } else {
            // Fallback to current date if parsing fails
            formattedDate = new Date().toISOString().split('T')[0];
          }
        } catch (dateError) {
          console.warn(`Could not parse date '${voucher.date}', using current date`);
          formattedDate = new Date().toISOString().split('T')[0];
        }
      }
    } else {
      // Fallback for non-string dates
      formattedDate = new Date().toISOString().split('T')[0];
    }

    // Ensure all values are properly defined (never undefined)
    let isInterState = false;
    let invoiceNo = null;
    let party = null;
    let totalTaxableAmount = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let total = 0;
    let account = null;
    let amount = 0;
    let fromAccount = null;
    let toAccount = null;
    let totalDebit = 0;
    let totalCredit = 0;

    if (voucher.type === 'Purchase' || voucher.type === 'Sales') {
      const spVoucher = voucher as SalesPurchaseVoucher;
      isInterState = Boolean(spVoucher.isInterState);
      invoiceNo = spVoucher.invoiceNo || null;
      party = spVoucher.party || null;
      totalTaxableAmount = Number(spVoucher.totalTaxableAmount) || 0;
      totalCgst = Number(spVoucher.totalCgst) || 0;
      totalSgst = Number(spVoucher.totalSgst) || 0;
      totalIgst = Number(spVoucher.totalIgst) || 0;
      total = Number(spVoucher.total) || 0;
    } else if (voucher.type === 'Payment' || voucher.type === 'Receipt') {
      const prVoucher = voucher as PaymentReceiptVoucher;
      party = prVoucher.party || null;
      account = prVoucher.account || null;
      amount = Number(prVoucher.amount) || 0;
      total = Number(prVoucher.amount) || 0;
    } else if (voucher.type === 'Contra') {
      const cVoucher = voucher as ContraVoucher;
      fromAccount = cVoucher.fromAccount || null;
      toAccount = cVoucher.toAccount || null;
      amount = Number(cVoucher.amount) || 0;
      total = Number(cVoucher.amount) || 0;
    } else if (voucher.type === 'Journal') {
      const jVoucher = voucher as JournalVoucher;
      totalDebit = Number(jVoucher.totalDebit) || 0;
      totalCredit = Number(jVoucher.totalCredit) || 0;
    }

    const values = [
      voucher.id,
      voucher.type,
      formattedDate,
      voucher.narration || null,
      isInterState,
      invoiceNo,
      party,
      totalTaxableAmount,
      totalCgst,
      totalSgst,
      totalIgst,
      total,
      account,
      amount,
      fromAccount,
      toAccount,
      totalDebit,
      totalCredit,
    ];

    // Ensure no undefined values in the array
    for (let i = 0; i < values.length; i++) {
      if (values[i] === undefined) {
        console.warn(`Undefined value at index ${i} for voucher ${voucher.id}, setting to null`);
        values[i] = null;
      }
    }

    await connection.execute(
      `INSERT INTO vouchers
      (id, type, date, narration, is_inter_state, invoice_no, party, total_taxable_amount,
       total_cgst, total_sgst, total_igst, total, account, amount, from_account, to_account,
       total_debit, total_credit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        type = VALUES(type), date = VALUES(date), narration = VALUES(narration),
        is_inter_state = VALUES(is_inter_state), invoice_no = VALUES(invoice_no),
        party = VALUES(party), total_taxable_amount = VALUES(total_taxable_amount),
        total_cgst = VALUES(total_cgst), total_sgst = VALUES(total_sgst),
        total_igst = VALUES(total_igst), total = VALUES(total),
        account = VALUES(account), amount = VALUES(amount),
        from_account = VALUES(from_account), to_account = VALUES(to_account),
        total_debit = VALUES(total_debit), total_credit = VALUES(total_credit)`,
      values
    );



    // Insert journal entries for Journal vouchers (delete existing first)
    if (voucher.type === "Journal") {
      // Delete existing entries for this voucher
      await connection.execute("DELETE FROM journal_entries WHERE voucher_id = ?", [voucher.id]);

      const jVoucher = voucher as JournalVoucher;
      if (jVoucher.entries && Array.isArray(jVoucher.entries)) {
        for (const entry of jVoucher.entries) {
          const entryValues = [
            voucher.id,
            entry.ledger || '',
            Number(entry.debit) || 0,
            Number(entry.credit) || 0,
          ];

          await connection.execute(
            `INSERT INTO journal_entries (voucher_id, ledger, debit, credit) VALUES (?, ?, ?, ?)`,
            entryValues
          );
        }
      }
    }

  // Removed noisy debug log: 'Single voucher saved successfully'
  } catch (error) {
    console.error(`❌ Error saving single voucher ${voucher.id}:`, error);
    throw error;
  }
};

const saveVouchers = async (vouchers: Voucher[]): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  console.log(`Saving ${vouchers.length} vouchers`);

  // Use transaction to ensure atomicity
  await connection.beginTransaction();

  try {
    // Clear existing data (delete child tables first due to foreign keys)
    await connection.execute("DELETE FROM journal_entries");
    console.log("Deleted journal_entries");

    await connection.execute("DELETE FROM vouchers");
    console.log("Deleted vouchers");

    for (const voucher of vouchers) {
      // ✅ Fix: Convert various date formats → MySQL-compatible date (YYYY-MM-DD)
      let formattedDate = voucher.date;
      if (typeof voucher.date === "string") {
        // Handle different date formats from Gemini AI
        if (voucher.date.includes('T')) {
          // ISO format: '2024-01-06T18:30:00.000Z' → '2024-01-06'
          formattedDate = voucher.date.split("T")[0];
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(voucher.date)) {
          // Already in YYYY-MM-DD format
          formattedDate = voucher.date;
        } else {
          // Handle DD-MMM-YY format like '26-Aug-24' → '2024-08-26'
          try {
            const date = new Date(voucher.date);
            if (!isNaN(date.getTime())) {
              formattedDate = date.toISOString().split('T')[0];
            } else {
              // Fallback to current date if parsing fails
              formattedDate = new Date().toISOString().split('T')[0];
            }
          } catch (dateError) {
            console.warn(`Could not parse date '${voucher.date}', using current date`);
            formattedDate = new Date().toISOString().split('T')[0];
          }
        }
      } else {
        // Fallback for non-string dates
        formattedDate = new Date().toISOString().split('T')[0];
      }

      // Insert main voucher - ensure all values are defined
      let isInterState = false;
      let invoiceNo = null;
      let party = null;
      let totalTaxableAmount = 0;
      let totalCgst = 0;
      let totalSgst = 0;
      let totalIgst = 0;
      let total = 0;
      let account = null;
      let amount = 0;
      let fromAccount = null;
      let toAccount = null;
      let totalDebit = 0;
      let totalCredit = 0;

      if (voucher.type === 'Purchase' || voucher.type === 'Sales') {
        const spVoucher = voucher as SalesPurchaseVoucher;
        isInterState = spVoucher.isInterState || false;
        invoiceNo = spVoucher.invoiceNo || null;
        party = spVoucher.party || null;
        totalTaxableAmount = spVoucher.totalTaxableAmount || 0;
        totalCgst = spVoucher.totalCgst || 0;
        totalSgst = spVoucher.totalSgst || 0;
        totalIgst = spVoucher.totalIgst || 0;
        total = spVoucher.total || 0;
      } else if (voucher.type === 'Payment' || voucher.type === 'Receipt') {
        const prVoucher = voucher as PaymentReceiptVoucher;
        party = prVoucher.party || null;
        account = prVoucher.account || null;
        amount = prVoucher.amount || 0;
        total = prVoucher.amount || 0;
      } else if (voucher.type === 'Contra') {
        const cVoucher = voucher as ContraVoucher;
        fromAccount = cVoucher.fromAccount || null;
        toAccount = cVoucher.toAccount || null;
        amount = cVoucher.amount || 0;
        total = cVoucher.amount || 0;
      } else if (voucher.type === 'Journal') {
        const jVoucher = voucher as JournalVoucher;
        totalDebit = jVoucher.totalDebit || 0;
        totalCredit = jVoucher.totalCredit || 0;
      }

      const values = [
        voucher.id,
        voucher.type,
        formattedDate,
        voucher.narration || null,
        isInterState,
        invoiceNo,
        party,
        totalTaxableAmount,
        totalCgst,
        totalSgst,
        totalIgst,
        total,
        account,
        amount,
        fromAccount,
        toAccount,
        totalDebit,
        totalCredit,
      ];

      await connection.execute(
        `INSERT INTO vouchers
        (id, type, date, narration, is_inter_state, invoice_no, party, total_taxable_amount,
         total_cgst, total_sgst, total_igst, total, account, amount, from_account, to_account,
         total_debit, total_credit)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values
      );



      // Insert journal entries for Journal vouchers
      if (voucher.type === "Journal" && (voucher as JournalVoucher).entries) {
        for (const entry of (voucher as JournalVoucher).entries) {
          await connection.execute(
            `INSERT INTO journal_entries (voucher_id, ledger, debit, credit) VALUES (?, ?, ?, ?)`,
            [voucher.id, entry.ledger, entry.debit, entry.credit]
          );
        }
      }
    }

    await connection.commit();
    console.log("Transaction committed successfully");
  } catch (error) {
    await connection.rollback();
    console.error("Transaction rolled back due to error:", error);
    throw error;
  }
};

export const loadLedgerGroupsFromMasters = async (): Promise<LedgerGroupMaster[]> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT name, under FROM masters WHERE type = 'LedgerGroup' ORDER BY name"
    );

    return (rows as any[]).map(row => ({
      name: row.name,
      under: row.under
    }));
  } catch (error) {
    console.error("Error loading ledger groups from masters:", error);
    throw error;
  }
};

export const loadLedgersFromMasters = async (): Promise<Ledger[]> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT name, under as `group`, gstin, registration_type as registrationType, state FROM masters WHERE type = 'Ledger' ORDER BY name"
    );

    return (rows as any[]).map(row => ({
      name: row.name,
      group: row.group,
      gstin: row.gstin,
      registrationType: row.registrationType,
      state: row.state
    }));
  } catch (error) {
    console.error("Error loading ledgers from masters:", error);
    throw error;
  }
};

export const loadUnitsFromInventory = async (): Promise<{ name: string }[]> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT name FROM inventory WHERE type = 'Unit' ORDER BY name"
    );

    return (rows as any[]).map(row => ({
      name: row.name
    }));
  } catch (error) {
    console.error("Error loading units from inventory:", error);
    throw error;
  }
};

export const loadStockGroupsFromInventory = async (): Promise<{ name: string }[]> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT name FROM inventory WHERE type = 'StockGroup' ORDER BY name"
    );

    return (rows as any[]).map(row => ({
      name: row.name
    }));
  } catch (error) {
    console.error("Error loading stock groups from inventory:", error);
    throw error;
  }
};

export const loadStockItemsFromInventory = async (): Promise<{ name: string; group: string; unit: string; hsn?: string; gstRate?: number; quantity?: number }[]> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT name, `group`, unit, hsn, gst_rate as gstRate, quantity FROM inventory WHERE type = 'StockItem' ORDER BY name"
    );

    return (rows as any[]).map(row => ({
      name: row.name,
      group: row.group,
      unit: row.unit,
      hsn: row.hsn,
      gstRate: parseFloat(row.gstRate) || 0,
      quantity: parseFloat(row.quantity) || 0
    }));
  } catch (error) {
    console.error("Error loading stock items from inventory:", error);
    throw error;
  }
};

export const loadData = async <T>(tableName: string): Promise<T[]> => {
  if (!connection) {
    console.log(`Database not connected, returning empty array for ${tableName}`);
    return [] as T[];
  }

  try {
    // Map route names to actual table names
    const tableNameMapping: { [key: string]: string } = {
      "company-details": "company_details",
      "ledger-groups": "ledger_groups",
      "stock-groups": "stock_groups",
      "stock-items": "stock_items"
    };

    const actualTableName = tableNameMapping[tableName] || tableName;

    if (tableName === "vouchers") {
      return (await loadVouchers()) as T[];
    } else if (tableName === "ledger_groups" || tableName === "ledger-groups") {
      return (await loadLedgerGroupsFromMasters()) as T[];
    } else if (tableName === "ledgers") {
      return (await loadLedgersFromMasters()) as T[];
    } else if (tableName === "units") {
      return (await loadUnitsFromInventory()) as T[];
    } else if (tableName === "stock_groups" || tableName === "stock-groups") {
      return (await loadStockGroupsFromInventory()) as T[];
    } else if (tableName === "stock_items" || tableName === "stock-items") {
      return (await loadStockItemsFromInventory()) as T[];
    } else {
      const [rows] = await connection.execute(`SELECT * FROM ${actualTableName}`);
      // Map snake_case columns back to camelCase properties
      const propertyMappings: { [key: string]: string } = {
        registration_type: 'registrationType',
        gst_rate: 'gstRate',
      };
      const mappedRows = (rows as any[]).map(row => {
        const mappedRow: any = {};
        for (const [key, value] of Object.entries(row)) {
          mappedRow[propertyMappings[key] || key] = value;
        }
        return mappedRow;
      });
      return mappedRows as T[];
    }
  } catch (error) {
    console.error(`Error loading from ${tableName}:`, error);
    // Return empty array instead of throwing error
    return [] as T[];
  }
};

const loadVouchers = async (): Promise<Voucher[]> => {
  if (!connection) throw new Error("Database not connected");

  const [voucherRows] = await connection.execute(
    "SELECT * FROM vouchers ORDER BY date DESC"
  );

  const vouchers: Voucher[] = [];

  for (const row of voucherRows as any[]) {
    const voucher: any = {
      id: row.id,
      type: row.type,
      date: row.date,
      narration: row.narration,
    };

    if (row.type === "Purchase" || row.type === "Sales") {
      voucher.isInterState = row.is_inter_state;
      voucher.invoiceNo = row.invoice_no;
      voucher.party = row.party;
      voucher.totalTaxableAmount = parseFloat(row.total_taxable_amount);
      voucher.totalCgst = parseFloat(row.total_cgst);
      voucher.totalSgst = parseFloat(row.total_sgst);
      voucher.totalIgst = parseFloat(row.total_igst);
      voucher.total = parseFloat(row.total);


    } else if (row.type === "Payment" || row.type === "Receipt") {
      voucher.account = row.account;
      voucher.party = row.party;
      voucher.amount = parseFloat(row.amount);
    } else if (row.type === "Contra") {
      voucher.fromAccount = row.from_account;
      voucher.toAccount = row.to_account;
      voucher.amount = parseFloat(row.amount);
    } else if (row.type === "Journal") {
      voucher.totalDebit = parseFloat(row.total_debit);
      voucher.totalCredit = parseFloat(row.total_credit);

      // Load journal entries
      const [entryRows] = await connection.execute(
        "SELECT * FROM journal_entries WHERE voucher_id = ? ORDER BY id",
        [row.id]
      );
      voucher.entries = (entryRows as any[]).map((entry) => ({
        ledger: entry.ledger,
        debit: parseFloat(entry.debit),
        credit: parseFloat(entry.credit),
      }));
    }

    vouchers.push(voucher as Voucher);
  }

  return vouchers;
};

// Settings functions
export const saveSetting = async (
  settingKey: string,
  settingValue: any,
  settingType: 'string' | 'number' | 'boolean' | 'json' = 'string',
  category: string = 'general'
): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const value = settingType === 'json' ? JSON.stringify(settingValue) : String(settingValue);

    await connection.execute(
      `INSERT INTO company_information (setting_key, setting_value, setting_type, category)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         setting_value = VALUES(setting_value),
         setting_type = VALUES(setting_type),
         category = VALUES(category),
         updated_at = CURRENT_TIMESTAMP`,
      [settingKey, value, settingType, category]
    );

    console.log(`Saved setting: ${settingKey}`);
  } catch (error) {
    console.error("Error saving setting:", error);
    throw error;
  }
};

export const loadSetting = async (settingKey: string): Promise<any> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT setting_value, setting_type FROM company_information WHERE setting_key = ?",
      [settingKey]
    );

    if ((rows as any[]).length === 0) {
      return null;
    }

    const row = (rows as any[])[0];
    const { setting_value, setting_type } = row;

    switch (setting_type) {
      case 'number':
        return parseFloat(setting_value);
      case 'boolean':
        return setting_value === 'true';
      case 'json':
        return JSON.parse(setting_value);
      default:
        return setting_value;
    }
  } catch (error) {
    console.error("Error loading setting:", error);
    throw error;
  }
};

export const loadSettingsByCategory = async (category: string): Promise<{[key: string]: any}> => {
  if (!connection) throw new Error("Database not connected");

  try {
    const [rows] = await connection.execute(
      "SELECT setting_key, setting_value, setting_type FROM company_information WHERE category = ?",
      [category]
    );

    const settings: {[key: string]: any} = {};

    for (const row of rows as any[]) {
      const { setting_key, setting_value, setting_type } = row;

      switch (setting_type) {
        case 'number':
          settings[setting_key] = parseFloat(setting_value);
          break;
        case 'boolean':
          settings[setting_key] = setting_value === 'true';
          break;
        case 'json':
          settings[setting_key] = JSON.parse(setting_value);
          break;
        default:
          settings[setting_key] = setting_value;
      }
    }

    return settings;
  } catch (error) {
    console.error("Error loading settings by category:", error);
    throw error;
  }
};

export const saveCompanySettings = async (companyDetails: any): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    // Validate and ensure voucherNumbering is properly structured
    let voucherNumberingJson = null;
    if (companyDetails.voucherNumbering) {
      // Ensure voucherNumbering is a valid object, not a corrupted string
      if (typeof companyDetails.voucherNumbering === 'object' && companyDetails.voucherNumbering !== null) {
        // Validate structure
        const defaults = {
          Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
          Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
        };

        const validated = {
          Sales: companyDetails.voucherNumbering.Sales || defaults.Sales,
          Purchase: companyDetails.voucherNumbering.Purchase || defaults.Purchase
        };

        voucherNumberingJson = JSON.stringify(validated);
      } else if (typeof companyDetails.voucherNumbering === 'string') {
        // If it's a string, try to parse and validate it
        try {
          const parsed = JSON.parse(companyDetails.voucherNumbering);
          if (typeof parsed === 'object' && parsed !== null) {
            const defaults = {
              Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
              Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
            };

            const validated = {
              Sales: parsed.Sales || defaults.Sales,
              Purchase: parsed.Purchase || defaults.Purchase
            };

            voucherNumberingJson = JSON.stringify(validated);
          } else {
            // Invalid object, use defaults
            voucherNumberingJson = JSON.stringify({
              Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
              Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
            });
          }
        } catch (parseError) {
          // Invalid JSON string, use defaults
          console.warn('Invalid voucherNumbering string provided, using defaults');
          voucherNumberingJson = JSON.stringify({
            Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
            Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
          });
        }
      } else {
        // Invalid type, use defaults
        voucherNumberingJson = JSON.stringify({
          Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
          Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
        });
      }
    }

    await connection.execute(
      `INSERT INTO company_informations
      (company_name, address_line1, state, phone, email, website, gstin, pan, cin, voucher_numbering)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        company_name = VALUES(company_name),
        address_line1 = VALUES(address_line1),
        state = VALUES(state),
        phone = VALUES(phone),
        email = VALUES(email),
        website = VALUES(website),
        gstin = VALUES(gstin),
        pan = VALUES(pan),
        cin = VALUES(cin),
        voucher_numbering = VALUES(voucher_numbering)`,
      [
        companyDetails.name,
        companyDetails.address,
        companyDetails.state,
        companyDetails.phone,
        companyDetails.email,
        companyDetails.website,
        companyDetails.gstin,
        companyDetails.pan,
        companyDetails.cin,
        voucherNumberingJson
      ]
    );

    console.log("Company settings saved successfully");
  } catch (error) {
    console.error("Error saving company settings:", error);
    throw error;
  }
};

export const loadCompanySettings = async (): Promise<any> => {
  if (!connection) {
    console.log("Database not connected, returning default company settings");
    return {
      name: 'AI-Accounting',
      address: '',
      email: '',
      phone: '',
      website: '',
      gstin: '',
      state: 'Maharashtra',
      pan: '',
      cin: '',
      voucherNumbering: {
        Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
        Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
      }
    };
  }

  try {
    const [rows] = await connection.execute(
      "SELECT company_name, address_line1, state, phone, email, website, gstin, pan, cin, voucher_numbering FROM company_informations LIMIT 1"
    );

    if ((rows as any[]).length === 0) {
      return {
        name: 'AI-Accounting',
        address: '',
        email: '',
        phone: '',
        website: '',
        gstin: '',
        state: 'Maharashtra',
        pan: '',
        cin: '',
        voucherNumbering: {
          Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
          Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
        }
      };
    }

    const row = (rows as any[])[0];
    const companyDetails: any = {
      name: row.company_name || 'AI-Accounting',
      address: row.address_line1 || '',
      email: row.email || '',
      phone: row.phone || '',
      website: row.website || '',
      gstin: row.gstin || '',
      state: row.state || 'Maharashtra',
      pan: row.pan || '',
      cin: row.cin || '',
      voucherNumbering: (() => {
        try {
          if (!row.voucher_numbering || (typeof row.voucher_numbering === 'string' && row.voucher_numbering.trim() === '')) {
            return {
              Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
              Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
            };
          }

          // Handle corrupted data that might be "[object Object]" or other invalid strings
          const voucherData = typeof row.voucher_numbering === 'string' ? row.voucher_numbering.trim() : '';
          if (voucherData === '[object Object]' || voucherData === 'null' || voucherData === 'undefined') {
            console.warn('Detected corrupted voucher_numbering data, using defaults');
            return {
              Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
              Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
            };
          }

          // Try to parse as JSON
          const parsed = JSON.parse(voucherData);

          // Validate that it's an object with expected structure
          if (typeof parsed === 'object' && parsed !== null) {
            // Ensure it has the expected voucher types
            const defaults = {
              Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
              Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
            };

            return {
              Sales: parsed.Sales || defaults.Sales,
              Purchase: parsed.Purchase || defaults.Purchase
            };
          } else {
            throw new Error('Parsed data is not a valid object');
          }
        } catch (error) {
          console.warn('Invalid voucher_numbering JSON, using defaults:', error.message);
          return {
            Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
            Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
          };
        }
      })()
    };

    return companyDetails;
  } catch (error) {
    console.error("Error loading company settings:", error);
    // Return default settings instead of throwing error
    return {
      name: 'AI-Accounting',
      address: '',
      email: '',
      phone: '',
      website: '',
      gstin: '',
      state: 'Maharashtra',
      pan: '',
      cin: '',
      voucherNumbering: {
        Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
        Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
      }
    };
  }
};

// User authentication functions
export const registerUser = async (userData: { username: string; companyName: string; email?: string; password: string; selectedPlan: string; logoPath?: string }): Promise<void> => {
  if (!connection) throw new Error("Database not connected");

  try {
    await connection.execute(
      "INSERT INTO users (username, company_name, email, password, selected_plan, logo_path) VALUES (?, ?, ?, ?, ?, ?)",
      [userData.username, userData.companyName, userData.email || null, userData.password, userData.selectedPlan, userData.logoPath || null]
    );

    console.log(`User registered: ${userData.username}`);
  } catch (error) {
    console.error("Error registering user:", error);
    throw error;
  }
};

export const authenticateUser = async (username: string, password: string): Promise<any> => {
  if (!connection) {
    console.log("Database not connected, using default authentication");
    // For demo purposes, allow login with admin/admin123 or any credentials
    if (username === 'admin' && password === 'admin123') {
      return {
        id: 1,
        username: 'admin',
        company_name: 'AI-Accounting Demo',
        email: 'admin@ai-accounting.com',
        selected_plan: 'Enterprise'
      };
    }
    return null;
  }

  try {
    const [rows] = await connection.execute(
      "SELECT id, username, company_name, email, selected_plan FROM users WHERE username = ? AND password = ?",
      [username, password]
    );

    if ((rows as any[]).length === 0) {
      return null;
    }

    return (rows as any[])[0];
  } catch (error) {
    console.error("Error authenticating user:", error);
    // Return default user for demo purposes
    if (username === 'admin' && password === 'admin123') {
      return {
        id: 1,
        username: 'admin',
        company_name: 'AI-Accounting Demo',
        email: 'admin@ai-accounting.com',
        selected_plan: 'Enterprise'
      };
    }
    throw error;
  }
};
