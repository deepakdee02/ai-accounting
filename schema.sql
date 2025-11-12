-- MySQL schema for AI Accounting application

CREATE DATABASE IF NOT EXISTS ai_accounting;
USE ai_accounting;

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
    user_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    gstin VARCHAR(15),
    state VARCHAR(100),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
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
    user_id INT NOT NULL,
    type ENUM('LedgerGroup', 'Ledger') NOT NULL,
    name VARCHAR(255) NOT NULL,
    under VARCHAR(255), -- For ledger groups: parent group, for ledgers: group name
    gstin VARCHAR(15), -- Only for ledgers
    registration_type ENUM('Registered', 'Unregistered', 'Composition'), -- Only for ledgers
    state VARCHAR(100), -- Only for ledgers
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_name_type_user (name, type, user_id),
    INDEX idx_user_id (user_id)
);

-- Inventory table (consolidated for units, stock groups, and stock items)
CREATE TABLE IF NOT EXISTS inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type ENUM('Unit', 'StockGroup', 'StockItem') NOT NULL,
    name VARCHAR(255) NOT NULL,
    -- For StockItem specific fields
    `group` VARCHAR(255), -- Stock group name
    unit VARCHAR(100), -- Unit name
    hsn VARCHAR(10), -- HSN code
    gst_rate DECIMAL(5,2), -- GST rate
    quantity DECIMAL(10,2) DEFAULT 0, -- Current quantity
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_name_type_user (name, type, user_id),
    INDEX idx_user_id (user_id)
);

-- Vouchers table (base table for all voucher types)
CREATE TABLE IF NOT EXISTS vouchers (
    id VARCHAR(50) PRIMARY KEY,
    user_id INT NOT NULL,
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
    total_credit DECIMAL(15,2) DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);

-- Journal Entries table (for Journal vouchers)
CREATE TABLE IF NOT EXISTS journal_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    voucher_id VARCHAR(50) NOT NULL,
    ledger VARCHAR(255) NOT NULL,
    debit DECIMAL(15,2) DEFAULT 0,
    credit DECIMAL(15,2) DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);

-- Indexes for better performance
CREATE INDEX idx_vouchers_type ON vouchers(type);
CREATE INDEX idx_journal_entries_voucher_id ON journal_entries(voucher_id);
