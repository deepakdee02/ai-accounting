// ✅ Always load .env first
import dotenv from "dotenv";

// Load .env from current directory (backend directory when running from there)
dotenv.config();

import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import * as dbService from "./services/dbService.js";
import {
  extractInvoiceDataWithRetry,
  getAgentResponse,
  generateVoucherNarration,
} from "./services/geminiService.js";

console.log("Current working directory:", process.cwd());
console.log("Environment variables loaded:");
console.log("GEMINI_API_KEY exists:", !!process.env.GEMINI_API_KEY);
console.log("GEMINI_API_KEY length:", process.env.GEMINI_API_KEY?.length);
console.log("Database:", process.env.DB_NAME);
console.log("PORT:", process.env.PORT);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 5004; // Use env PORT or default to 5004 to avoid conflicts

// ✅ Middleware
app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174",
      "http://192.168.1.2:5173",
    ],
    credentials: true,
  })
);
app.use(express.json());

// ✅ Multer memory storage
const upload = multer({ storage: multer.memoryStorage() });

// ✅ Initialize DB (don't exit on failure to allow server to start)
dbService
  .initDB()
  .then(() => console.log("✅ MySQL database connected successfully"))
  .catch((err) => {
    console.error("❌ Failed to initialize database:", err);
    console.log("⚠️  Server will start without database connection. Some features may not work.");
  });
const createBasicRoutes = (path: string, table: string) => {
  app.get(`/api/${path}`, async (req, res) => {
    try {
      const data = await dbService.loadData(table);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(`/api/${path}`, async (req, res) => {
    try {
      await dbService.saveData(
        table,
        Array.isArray(req.body) ? req.body : [req.body]
      );
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
};

// Function to create initial data for a user after login
const createInitialDataForUser = async (user: any) => {
  try {
    console.log(`🔄 Creating initial data for user: ${user.username}`);

    // Check if company details already exist
    const existingCompanyDetails = await dbService.loadData("company_details");
    if (existingCompanyDetails.length === 0) {
      // Create company details using username
      const companyDetails = [{
        name: user.company_name || `${user.username}'s Company`,
        address: '',
        gstin: '',
        state: 'Maharashtra'
      }];
      await dbService.saveData("company_details", companyDetails);
      console.log("Created company details for user");
    }

    // Check if ledger groups exist
    const existingLedgerGroups = await dbService.loadData("ledger_groups");
    if (existingLedgerGroups.length === 0) {
      // Create default ledger groups
      const ledgerGroups = [
        { name: 'Primary', under: '' },
        { name: 'Current Assets', under: 'Primary' },
        { name: 'Current Liabilities', under: 'Primary' },
        { name: 'Fixed Assets', under: 'Primary' },
        { name: 'Indirect Expenses', under: 'Primary' },
        { name: 'Indirect Incomes', under: 'Primary' },
        { name: 'Direct Expenses', under: 'Indirect Expenses' },
        { name: 'Direct Incomes', under: 'Indirect Incomes' },
        { name: 'Bank Accounts', under: 'Current Assets' },
        { name: 'Cash-in-Hand', under: 'Current Assets' },
        { name: 'Sundry Debtors', under: 'Current Assets' },
        { name: 'Sundry Creditors', under: 'Current Liabilities' },
        { name: 'Duties & Taxes', under: 'Current Liabilities' },
        { name: 'Purchase Accounts', under: 'Indirect Expenses' },
        { name: 'Sales Accounts', under: 'Indirect Incomes' },
        { name: 'Loans (Liability)', under: 'Primary' }
      ];
      await dbService.saveLedgerGroupsToMasters(ledgerGroups);
      console.log("Created ledger groups for user");
    }

    // Check if ledgers exist
    const existingLedgers = await dbService.loadData("ledgers");
    if (existingLedgers.length === 0) {
      // Create default ledgers
      const ledgers = [
        { name: 'Cash', group: 'Cash-in-Hand' },
        { name: 'HDFC Bank', group: 'Bank Accounts' },
        { name: 'ICICI Bank', group: 'Bank Accounts' },
        { name: 'CGST', group: 'Duties & Taxes' },
        { name: 'SGST', group: 'Duties & Taxes' },
        { name: 'IGST', group: 'Duties & Taxes' },
        { name: 'Purchase', group: 'Purchase Accounts' },
        { name: 'Sales', group: 'Sales Accounts' },
        { name: 'Salary', group: 'Direct Expenses' },
        { name: 'Rent', group: 'Direct Expenses' }
      ];
      await dbService.saveLedgersToMasters(ledgers);
      console.log("Created ledgers for user");
    }

    // Check if units exist
    const existingUnits = await dbService.loadData("units");
    if (existingUnits.length === 0) {
      // Create default units
      const units = [
        { name: 'Nos' },
        { name: 'Kg' },
        { name: 'Ltr' },
        { name: 'Mtr' },
        { name: 'Box' },
        { name: 'Pack' }
      ];
      await dbService.saveUnitsToInventory(units);
      console.log("Created units for user");
    }

    // Check if stock groups exist
    const existingStockGroups = await dbService.loadData("stock_groups");
    if (existingStockGroups.length === 0) {
      // Create default stock groups
      const stockGroups = [
        { name: 'Primary' },
        { name: 'Finished Goods' },
        { name: 'Raw Materials' }
      ];
      await dbService.saveStockGroupsToInventory(stockGroups);
      console.log("Created stock groups for user");
    }

    // Check if stock items exist
    const existingStockItems = await dbService.loadData("stock_items");
    if (existingStockItems.length === 0) {
      // Create default stock items
      const stockItems = [
        { name: 'Product A', group: 'Finished Goods', unit: 'Nos', hsn: '123456', gstRate: 18 },
        { name: 'Raw Material A', group: 'Raw Materials', unit: 'Kg', hsn: '456789', gstRate: 18 }
      ];
      await dbService.saveStockItemsToInventory(stockItems);
      console.log("Created stock items for user");
    }

    console.log(`Initial data creation completed for user: ${user.username}`);
  } catch (error) {
    console.error(`Error creating initial data for user ${user.username}:`, error);
    // Don't throw error to prevent login failure
  }
};

// Basic CRUD endpoints
createBasicRoutes("company-details", "company_details");
createBasicRoutes("ledgers", "ledgers");
createBasicRoutes("ledger-groups", "ledger_groups");
createBasicRoutes("units", "units");
createBasicRoutes("stock-groups", "stock_groups");
createBasicRoutes("stock-items", "stock_items");

// User authentication endpoints
app.post("/api/auth/register", upload.single("logo"), async (req, res) => {
  try {
    const { username, companyName, email, password, selectedPlan } = req.body;

    // Handle logo file upload
    let logoPath = null;
    if (req.file) {
      // Save logo file to a directory (you might want to create a uploads/logos directory)
      const logoDir = path.join(process.cwd(), 'uploads', 'logos');
      if (!fs.existsSync(logoDir)) {
        fs.mkdirSync(logoDir, { recursive: true });
      }

      const logoFilename = `${Date.now()}-${req.file.originalname}`;
      const logoFullPath = path.join(logoDir, logoFilename);

      fs.writeFileSync(logoFullPath, req.file.buffer);
      logoPath = `/uploads/logos/${logoFilename}`;
    }

    await dbService.registerUser({
      username,
      companyName,
      email: email || null,
      password,
      selectedPlan,
      logoPath
    });

    res.json({ success: true, message: "User registered successfully" });
  } catch (error: any) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await dbService.authenticateUser(username, password);
    if (user) {
      // Create initial data for the user after successful login
      await createInitialDataForUser(user);
      res.json({ success: true, user });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  } catch (error: any) {
    console.error("Login error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Company settings endpoints using company_information table
app.get("/api/company-settings", async (req, res) => {
  try {
    console.log("GET /api/company-settings called");
    const settings = await dbService.loadCompanySettings();
    console.log("Settings loaded:", settings);
    res.json(settings);
  } catch (error: any) {
    console.error("Error in GET /api/company-settings:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/company-settings", async (req, res) => {
  try {
    console.log("POST /api/company-settings called with body:", req.body);
    await dbService.saveCompanySettings(req.body);
    console.log("Settings saved successfully");
    res.json({ success: true });
  } catch (error: any) {
    console.error("Error in POST /api/company-settings:", error);
    res.status(500).json({ error: error.message });
  }
});

// Masters table endpoints
app.post("/api/masters/ledgers", async (req, res) => {
  try {
    const ledgers = Array.isArray(req.body) ? req.body : [req.body];
    await dbService.saveLedgersToMasters(ledgers);
    res.json({ success: true, message: `Saved ${ledgers.length} ledgers to masters table` });
  } catch (error: any) {
    console.error("Save ledgers to masters error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/masters/ledger-groups", async (req, res) => {
  try {
    const ledgerGroups = Array.isArray(req.body) ? req.body : [req.body];
    await dbService.saveLedgerGroupsToMasters(ledgerGroups);
    res.json({ success: true, message: `Saved ${ledgerGroups.length} ledger groups to masters table` });
  } catch (error: any) {
    console.error("Save ledger groups to masters error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Inventory table endpoints
app.post("/api/inventory/units", async (req, res) => {
  try {
    const units = Array.isArray(req.body) ? req.body : [req.body];
    await dbService.saveUnitsToInventory(units);
    res.json({ success: true, message: `Saved ${units.length} units to inventory table` });
  } catch (error: any) {
    console.error("Save units to inventory error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/inventory/stock-groups", async (req, res) => {
  try {
    const stockGroups = Array.isArray(req.body) ? req.body : [req.body];
    await dbService.saveStockGroupsToInventory(stockGroups);
    res.json({ success: true, message: `Saved ${stockGroups.length} stock groups to inventory table` });
  } catch (error: any) {
    console.error("Save stock groups to inventory error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/inventory/stock-items", async (req, res) => {
  try {
    const stockItems = Array.isArray(req.body) ? req.body : [req.body];
    await dbService.saveStockItemsToInventory(stockItems);
    res.json({ success: true, message: `Saved ${stockItems.length} stock items to inventory table` });
  } catch (error: any) {
    console.error("Save stock items to inventory error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Special voucher endpoint that appends instead of replaces
app.post("/api/vouchers", async (req, res) => {
  try {
    const voucher = req.body;
    await dbService.saveSingleVoucher(voucher);
    res.json({ success: true });
  } catch (error: any) {
    console.error("Save single voucher error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/vouchers", async (req, res) => {
  try {
    const data = await dbService.loadData("vouchers");
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ===============================
// 🤖 AI ROUTES
// ===============================

// 🧾 Invoice Extraction
app.post("/api/invoice-extract", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    // Get type from form data - ensure it's properly extracted
    const type = req.body.type || "Purchase";
    const save = req.body.save !== 'false'; // Default true, false only if explicitly 'false'

    console.log(`Invoice extraction requested - Type: ${type}, Save: ${save}`);

    const base64Data = req.file.buffer.toString("base64");
    const mockFile = {
      type: req.file.mimetype,
      name: req.file.originalname,
      size: req.file.size,
      buffer: req.file.buffer,
      toBase64: () =>
        Promise.resolve(`data:${req.file.mimetype};base64,${base64Data}`),
    };

    const extractedData = await extractInvoiceDataWithRetry(mockFile as any);

    let voucherId = null;
    let voucherSaved = false;

    if (save) {
      // Convert extracted data to voucher format
      voucherId = `INV-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      const voucher = {
        id: voucherId,
        type: type,
        date: extractedData.invoiceDate,
        narration: `${type} from ${extractedData.sellerName} - Invoice ${extractedData.invoiceNumber}`,
        isInterState: false, // Default to false, can be updated later
        invoiceNo: extractedData.invoiceNumber,
        dueDate: extractedData.dueDate,
        party: extractedData.sellerName,
        items: extractedData.lineItems.map(item => ({
          name: item.itemDescription,
          qty: item.quantity,
          rate: item.rate,
          taxableAmount: item.quantity * item.rate,
          cgstAmount: (item.quantity * item.rate * extractedData.cgstAmount) / extractedData.subtotal || 0,
          sgstAmount: (item.quantity * item.rate * extractedData.sgstAmount) / extractedData.subtotal || 0,
          igstAmount: 0, // Assuming intra-state for now
          totalAmount: item.quantity * item.rate + ((item.quantity * item.rate * (extractedData.cgstAmount + extractedData.sgstAmount)) / extractedData.subtotal || 0)
        })),
        totalTaxableAmount: extractedData.subtotal,
        totalCgst: extractedData.cgstAmount,
        totalSgst: extractedData.sgstAmount,
        totalIgst: 0, // Assuming intra-state for now
        total: extractedData.totalAmount
      };

      // Save voucher to database
      await dbService.saveSingleVoucher(voucher);
      voucherSaved = true;
    }

    // Return extracted data and save status
    res.json({
      ...extractedData,
      voucherId: voucherId,
      voucherSaved: voucherSaved
    });
  } catch (error: any) {
    console.error("Invoice extraction error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 💬 Accounting Chat Agent
app.post("/api/agent/message", async (req, res) => {
  try {
    const { message, contextData } = req.body;
    const response = await getAgentResponse(contextData, message);
    res.json(response);
  } catch (error: any) {
    console.error("Agent error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 💬 Accounting Chat Agent (Frontend compatible)
app.post("/api/agent-response", async (req, res) => {
  try {
    const { contextData, userQuery } = req.body;
    const response = await getAgentResponse(contextData, userQuery);
    res.json({ response });
  } catch (error: any) {
    console.error("Agent response error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 💬 Accounting Chat Agent with Web Grounding
app.post("/api/agent-response-grounded", async (req, res) => {
  try {
    const { userQuery } = req.body;
    const { getGroundedAgentResponse } = await import("./services/geminiService.js");
    const result = await getGroundedAgentResponse(userQuery);
    res.json(result);
  } catch (error: any) {
    console.error("Grounded agent response error:", error);
    res.status(500).json({ error: error.message });
  }
});

// 🧾 Voucher Narration
app.post("/api/generate-narration", async (req, res) => {
  try {
    const narration = await generateVoucherNarration(req.body);
    res.json({ narration });
  } catch (error: any) {
    console.error("Narration error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ Seed Ledger Groups (adds missing groups to existing database)
app.post("/api/seed-ledger-groups", async (req, res) => {
  try {
    console.log("Seeding ledger groups...");

    // Define comprehensive ledger groups directly in backend
    const comprehensiveLedgerGroups = [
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

    // Get existing groups
    const existingGroups = await dbService.loadData("ledger_groups") as any[];
    const existingNames = new Set(existingGroups.map(g => g.name));

    // Filter out groups that already exist
    const newGroups = comprehensiveLedgerGroups.filter(group => !existingNames.has(group.name));

    if (newGroups.length === 0) {
      return res.json({ success: true, message: "All ledger groups already exist", added: 0 });
    }

    // Save new groups to masters table
    await dbService.saveLedgerGroupsToMasters(newGroups);

    console.log(`✅ Added ${newGroups.length} new ledger groups`);
    res.json({
      success: true,
      message: `Added ${newGroups.length} new ledger groups`,
      added: newGroups.length,
      groups: newGroups.map(g => g.name)
    });
  } catch (error: any) {
    console.error("Seed ledger groups error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// 🚀 Start Server
app.listen(PORT, () => console.log(`🚀 Backend running on port ${PORT}`));
