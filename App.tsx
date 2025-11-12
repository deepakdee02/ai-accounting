import React, { useState, useCallback, useEffect } from 'react';
import type { Page, Ledger, Unit, StockItem, Voucher, ExtractedInvoiceData, CompanyDetails, LedgerGroupMaster, StockGroup, AgentMessage, SalesPurchaseVoucher } from './src/types';
import Sidebar from './components/Sidebar';
import DashboardPage from './components/DashboardPage';
import MastersPage from './components/MastersPage';
import InventoryPage from './components/InventoryPage';
import VouchersPage from './components/VouchersPage';
import ReportsPage from './components/ReportsPage';
import SettingsPage from './components/SettingsPage';
import LoginPage from './components/LoginPage';
import SignupPage from './components/SignupPage';
import Modal from './components/Modal';
import AIAgent from './components/AIAgent';
import Icon from './components/Icon';
import ErrorBoundary from './components/ErrorBoundary';
import MassUploadResultPage from './components/MassUploadResultPage';
import { extractInvoiceDataWithRetry, getAgentResponse, getGroundedAgentResponse } from './src/services/geminiService';
import { apiService } from './src/services/apiService';
import { initialLedgers, initialLedgerGroups, initialUnits, initialStockItems, initialStockGroups } from './src/initialData';
import { initialVouchers } from './src/initialVouchers';

const defaultCompanyDetails: CompanyDetails = { 
  name: 'AI-Accounting', address: '', gstin: '', state: 'Maharashtra',
  logo: '', email: '', phone: '', website: '', pan: '', cin: '',
  voucherNumbering: {
    Sales: { autoIncrement: true, prefix: 'INV-', nextNumber: 1, width: 4, suffix: '/24-25' },
    Purchase: { autoIncrement: true, prefix: 'PO-', nextNumber: 1, width: 4, suffix: '/24-25' }
  }
};

const App: React.FC = () => {
  // Load company name from localStorage immediately
  const savedCompanyName = localStorage.getItem('companyName');
  const initialCompanyDetails = { ...defaultCompanyDetails, name: savedCompanyName || 'Your Company Name' };

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [view, setView] = useState<'signup' | 'login'>('login');
  const [currentPage, setCurrentPage] = useState<Page>('Dashboard');
  const [isDataLoaded, setIsDataLoaded] = useState(false);


  // In-memory database state
  const [companyDetails, setCompanyDetails] = useState<CompanyDetails>(initialCompanyDetails);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [ledgerGroups, setLedgerGroups] = useState<LedgerGroupMaster[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [stockGroups, setStockGroups] = useState<StockGroup[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  
  // AI Flow State
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefilledVoucherData, setPrefilledVoucherData] = useState<ExtractedInvoiceData | null>(null);

  // AI Agent State
  const [isAgentOpen, setIsAgentOpen] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([
      { role: 'model', text: 'Hello! How can I help you with your accounting data today? Use the toggle below to search the web for up-to-date information.' }
  ]);
  const [isAgentLoading, setIsAgentLoading] = useState(false);
  
  // Import summary state
  const [importSummary, setImportSummary] = useState<{success: number, failed: number} | null>(null);

  // Mass upload result state
  const [massUploadResult, setMassUploadResult] = useState<Voucher[] | null>(null);



  // Load data from MySQL backend on initial mount
  useEffect(() => {
    const loadData = async () => {
      try {
        console.log('Loading data from MySQL backend...');

        // Load company name from localStorage
        const savedCompanyName = localStorage.getItem('companyName');

        // Load data from backend MySQL
        const [
          backendCompanyDetails, backendLedgers, backendLedgerGroups, backendUnits,
          backendStockGroups, backendStockItems, backendVouchers
        ] = await Promise.all([
          fetch('http://localhost:5003/api/company-settings').then(r => r.json()).catch(() => defaultCompanyDetails),
          fetch('http://localhost:5003/api/ledgers').then(r => r.json()).catch(() => []),
          fetch('http://localhost:5003/api/ledger-groups').then(r => r.json()).catch(() => []),
          fetch('http://localhost:5003/api/units').then(r => r.json()).catch(() => []),
          fetch('http://localhost:5003/api/stock-groups').then(r => r.json()).catch(() => []),
          fetch('http://localhost:5003/api/stock-items').then(r => r.json()).catch(() => []),
          fetch('http://localhost:5003/api/vouchers').then(r => r.json()).catch(() => [])
        ]);



        // Check if backend returned valid arrays (not error objects)
        const isValidData = Array.isArray(backendLedgers) && Array.isArray(backendLedgerGroups) &&
                           Array.isArray(backendUnits) && Array.isArray(backendStockGroups) &&
                           Array.isArray(backendStockItems) && Array.isArray(backendVouchers);

        // Always start fresh - don't load existing data
        console.log('Starting fresh for new login session...');
        const initialCompanyDetails = { ...defaultCompanyDetails, name: savedCompanyName || 'Your Company Name'};

        setCompanyDetails(initialCompanyDetails);
        setLedgers([]);
        setLedgerGroups([]);
        setUnits([]);
        setStockGroups([]);
        setStockItems([]);
        setVouchers([]);



      } catch (error) {
        console.error('Failed to load from MySQL backend:', error);
        // Start fresh with no data
        const savedCompanyName = localStorage.getItem('companyName');
        const initialCompanyDetails = { ...defaultCompanyDetails, name: savedCompanyName || 'Your Company Name'};
        setCompanyDetails(initialCompanyDetails);
        setLedgers([]);
        setLedgerGroups([]);
        setUnits([]);
        setStockGroups([]);
        setStockItems([]);
        setVouchers([]);
      }

      setIsDataLoaded(true);
    };
    loadData();
  }, []);




  const handleLogin = (user: any) => {
    if (user) {
      // Save company name to localStorage from user data
      localStorage.setItem('companyName', user.company_name);
      // Update company details with the logged-in user's company name
      setCompanyDetails(prev => ({ ...prev, name: user.company_name }));
    }
    setIsLoggedIn(true);
  };
  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentPage('Dashboard');
    setView('signup'); // Reset to signup screen on logout
  };

  const handleNavigate = (page: Page) => setCurrentPage(page);

  // --- Data mutation handlers ---
  const handleAddLedger = useCallback(async (ledger: Ledger) => {
    // Save to masters table in MySQL backend via API
    try {
      const response = await fetch('http://localhost:5003/api/masters/ledgers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ledger),
      });
      if (response.ok) {
        console.log(`✅ Saved ledger ${ledger.name} to masters table`);
      } else {
        console.error(`Failed to save ledger ${ledger.name} to masters table`);
      }
    } catch (error) {
      console.error(`Error saving ledger ${ledger.name} to masters table:`, error);
    }

    setLedgers(prev => [...prev, ledger].sort((a,b) => a.name.localeCompare(b.name)));
  }, []);

  const handleAddLedgerGroup = useCallback(async (group: LedgerGroupMaster) => {
    // Save to masters table in MySQL backend via API
    try {
      const response = await fetch('http://localhost:5003/api/masters/ledger-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(group),
      });
      if (response.ok) {
        console.log(`✅ Saved ledger group ${group.name} to masters table`);
      } else {
        console.error(`Failed to save ledger group ${group.name} to masters table`);
      }
    } catch (error) {
      console.error(`Error saving ledger group ${group.name} to masters table:`, error);
    }

    setLedgerGroups(prev => [...prev, group].sort((a,b) => a.name.localeCompare(b.name)));
  }, []);

  const handleAddUnit = useCallback(async (unit: Unit) => {
    // Save to inventory table in MySQL backend via API
    try {
      const response = await fetch('http://localhost:5003/api/inventory/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unit),
      });
      if (response.ok) {
        console.log(`✅ Saved unit ${unit.name} to inventory table`);
      } else {
        console.error(`Failed to save unit ${unit.name} to inventory table`);
      }
    } catch (error) {
      console.error(`Error saving unit ${unit.name} to inventory table:`, error);
    }

    setUnits(prev => [...prev, unit].sort((a,b) => a.name.localeCompare(b.name)));
  }, []);

  const handleAddStockGroup = useCallback(async (group: StockGroup) => {
    // Save to inventory table in MySQL backend via API
    try {
      const response = await fetch('http://localhost:5003/api/inventory/stock-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(group),
      });
      if (response.ok) {
        console.log(`✅ Saved stock group ${group.name} to inventory table`);
      } else {
        console.error(`Failed to save stock group ${group.name} to inventory table`);
      }
    } catch (error) {
      console.error(`Error saving stock group ${group.name} to inventory table:`, error);
    }

    setStockGroups(prev => [...prev, group].sort((a,b) => a.name.localeCompare(b.name)));
  }, []);

  const handleAddStockItem = useCallback(async (item: StockItem) => {
    // Save to inventory table in MySQL backend via API
    try {
      const response = await fetch('http://localhost:5003/api/inventory/stock-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      if (response.ok) {
        console.log(`✅ Saved stock item ${item.name} to inventory table`);
      } else {
        console.error(`Failed to save stock item ${item.name} to inventory table`);
      }
    } catch (error) {
      console.error(`Error saving stock item ${item.name} to inventory table:`, error);
    }

    setStockItems(prev => [...prev, item].sort((a,b) => a.name.localeCompare(b.name)));
  }, []);
  
  const handleAddVouchers = useCallback(async (vouchersToAdd: Voucher[], saveToMySQL: boolean = true) => {
    const newVouchers = vouchersToAdd.map(v => ({...v, id: v.id || new Date().toISOString() + Math.random()}));

    // Handle auto-incrementing voucher numbers
    let newCompanyDetails = { ...companyDetails };
    let detailsChanged = false;

    newVouchers.forEach(v => {
        if (v.type === 'Sales' || v.type === 'Purchase') {
            const config = newCompanyDetails.voucherNumbering?.[v.type];
            // Check if auto-increment is on and the invoice number was generated
            if (config?.autoIncrement) {
                const paddedNumber = String(config.nextNumber).padStart(config.width || 0, '0');
                const expectedInvoiceNo = `${config.prefix || ''}${paddedNumber}${config.suffix || ''}`;
                if (v.invoiceNo === expectedInvoiceNo) {
                    config.nextNumber++;
                    detailsChanged = true;
                }
            }
        }
    });

    if (detailsChanged) {
        setCompanyDetails(newCompanyDetails);
    }

    // Save each voucher to backend MySQL database only if saveToMySQL is true
    if (saveToMySQL) {
      console.log('Saving vouchers to backend MySQL...');
      for (const voucher of newVouchers) {
        try {
          const response = await fetch('http://localhost:5003/api/vouchers', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(voucher),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`Failed to save voucher ${voucher.id} to backend:`, errorText);
          } else {
            console.log(`✅ Saved voucher ${voucher.id} to backend MySQL`);
          }
        } catch (error) {
          console.error(`Error saving voucher ${voucher.id} to backend:`, error);
        }
      }
    } else {
      console.log('Skipping MySQL save - voucher will be saved when user clicks Save button');
    }

    setVouchers(prev => [...prev, ...newVouchers].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
  }, [companyDetails]);
  
  const handleUpdateVoucher = useCallback(async (updatedVoucher: Voucher) => {
    // Save updated voucher to backend MySQL database
    try {
      const response = await fetch('http://localhost:5003/api/vouchers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedVoucher),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Failed to update voucher ${updatedVoucher.id} in backend:`, errorText);
      } else {
        console.log(`✅ Updated voucher ${updatedVoucher.id} in backend MySQL`);
      }
    } catch (error) {
      console.error(`Error updating voucher ${updatedVoucher.id} in backend:`, error);
    }

    // Update main vouchers list
    setVouchers(prevVouchers =>
        prevVouchers.map(v => v.id === updatedVoucher.id ? updatedVoucher : v)
    );
    // Also update the mass upload result list being displayed
    setMassUploadResult(prevResult =>
        prevResult ? prevResult.map(v => v.id === updatedVoucher.id ? updatedVoucher : v) as Voucher[] : null
    );
  }, []);

  const handleMassUploadComplete = useCallback(async (vouchersToCreate: Voucher[]) => {
    try {
      console.log('Starting mass upload save...');

      // We need to assign IDs before showing them on the result page.
      const createdVouchers = vouchersToCreate.map(v => ({...v, id: v.id || new Date().toISOString() + Math.random() }));

      // Save each voucher to backend MySQL database
      console.log('Saving vouchers to backend MySQL...');
      for (const voucher of createdVouchers) {
        try {
          const response = await fetch('http://localhost:5003/api/vouchers', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(voucher),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`Failed to save voucher ${voucher.id} to backend:`, errorText);
          } else {
            console.log(`✅ Saved voucher ${voucher.id} to backend MySQL`);
          }
        } catch (error) {
          console.error(`Error saving voucher ${voucher.id} to backend:`, error);
        }
      }

      // First, add the vouchers to the main state
      setVouchers(prev => [...prev, ...createdVouchers].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()));

      // Then, store the result for the results page
      setMassUploadResult(createdVouchers);

      // Show success message
      setImportSummary({ success: createdVouchers.length, failed: 0 });

      // Finally, navigate to the results page
      setCurrentPage('MassUploadResult');

    } catch (error) {
      console.error('Mass upload save error:', error);
      setError('Failed to save mass uploaded vouchers');
    }
  }, []);
  
  const handleInvoiceUpload = useCallback(async (file: File, voucherType?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const extractedData = await extractInvoiceDataWithRetry(file);

      // Update extractedData to include the passed voucherType
      const updatedExtractedData = {
        ...extractedData,
        voucherType: voucherType || 'Purchase'
      };

      // Set prefilled data so the voucher form opens with this data
      // The voucher will be created and saved only when user clicks save button
      setPrefilledVoucherData(updatedExtractedData);

      // Show success message
      setImportSummary({ success: 1, failed: 0 });

      // Navigate to vouchers page to show the form with extracted data
      setCurrentPage('Vouchers');

    } catch (err) {
      console.error('Invoice upload error:', err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred during AI extraction.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSendMessageToAgent = async (message: string, useGrounding: boolean) => {
    const userMessage: AgentMessage = { role: 'user', text: message };
    setAgentMessages(prev => [...prev, userMessage]);
    setIsAgentLoading(true);

    try {
      let modelMessage: AgentMessage;
      if (useGrounding) {
        const response = await getGroundedAgentResponse(message);
        modelMessage = { role: 'model', text: response.text, sources: response.sources };
      } else {
        const contextData = JSON.stringify({
          vouchers,
          ledgers,
          stockItems,
          companyDetails,
        });
        const responseText = await getAgentResponse(contextData, message);
        modelMessage = { role: 'model', text: responseText };
      }
      setAgentMessages(prev => [...prev, modelMessage]);
    } catch (err) {
      const errorMessage: AgentMessage = { role: 'model', text: 'Sorry, I had trouble connecting to the AI. Please try again.' };
      setAgentMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsAgentLoading(false);
    }
  };

  const clearPrefilledData = useCallback(() => setPrefilledVoucherData(null), []);

  const handleSaveSettings = useCallback(async (details: CompanyDetails) => {
    try {
      const response = await fetch('http://localhost:5003/api/company-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details),
      });
      if (response.ok) {
        console.log('✅ Company settings saved to MySQL');
        setCompanyDetails(details);
      } else {
        console.error('Failed to save company settings');
      }
    } catch (error) {
      console.error('Error saving company settings:', error);
    }
  }, []);
  
  const renderPage = () => {
    if (!isDataLoaded) {
      return <div className="flex items-center justify-center h-full text-gray-500">Loading Data...</div>;
    }
    switch (currentPage) {
      case 'Dashboard': return <DashboardPage companyName={companyDetails.name} vouchers={vouchers} ledgers={ledgers} />;
      case 'Masters': return <MastersPage ledgers={ledgers} ledgerGroups={ledgerGroups} onAddLedger={handleAddLedger} onAddLedgerGroup={handleAddLedgerGroup} />;
      case 'Inventory': return <InventoryPage units={units} stockGroups={stockGroups} stockItems={stockItems} onAddUnit={handleAddUnit} onAddStockGroup={handleAddStockGroup} onAddStockItem={handleAddStockItem} />;
      case 'Vouchers': return <VouchersPage vouchers={vouchers} ledgers={ledgers} stockItems={stockItems} onAddVouchers={handleAddVouchers} prefilledData={prefilledVoucherData} clearPrefilledData={clearPrefilledData} onInvoiceUpload={handleInvoiceUpload} companyDetails={companyDetails} onMassUploadComplete={handleMassUploadComplete} />;
      case 'Reports': return <ErrorBoundary><ReportsPage vouchers={vouchers} ledgers={ledgers} ledgerGroups={ledgerGroups} stockItems={stockItems} /></ErrorBoundary>;
      case 'Settings': return <SettingsPage companyDetails={companyDetails} onSave={handleSaveSettings} />;
      case 'MassUploadResult': return <MassUploadResultPage 
        results={massUploadResult || []} 
        onDone={() => { setCurrentPage('Vouchers'); setMassUploadResult(null); }} 
        onUpdateVoucher={handleUpdateVoucher}
        ledgers={ledgers}
        stockItems={stockItems}
        companyDetails={companyDetails}
      />;
      default: return <div>Page not found</div>;
    }
  };

  if (!isLoggedIn) {
    if (view === 'signup') {
        return <SignupPage onSwitchToLogin={() => setView('login')} />;
    }
    return <LoginPage onLogin={handleLogin} onSwitchToSignup={() => setView('signup')} />;
  }

  return (
    <div className="flex h-screen bg-slate-100">
      <Sidebar currentPage={currentPage} onNavigate={handleNavigate} onLogout={handleLogout} companyName={companyDetails.name} />
      <main className="flex-1 ml-64 p-8 overflow-y-auto">
        {renderPage()}
      </main>
      <Modal isOpen={isLoading} title="AI Processing" type="loading">
        <p>Extracting invoice data with Gemini AI. This may take a moment...</p>
      </Modal>
      <Modal isOpen={!!error} onClose={() => setError(null)} title="Error" type="error">
        <p>{error}</p>
      </Modal>
      {importSummary && (
        <Modal isOpen={!!importSummary} onClose={() => setImportSummary(null)} title="Import Complete" type="success">
            <p>Successfully imported {importSummary.success} vouchers.</p>
            {importSummary.failed > 0 && <p className="text-yellow-700 mt-1">{importSummary.failed} rows were skipped due to errors or incorrect formatting.</p>}
        </Modal>
      )}

      <div className="fixed bottom-8 right-8 z-40">
        <button 
          onClick={() => setIsAgentOpen(true)}
          className="bg-blue-600 text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition-transform transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          aria-label="Open AI Assistant"
        >
          <Icon name="sparkles" className="w-8 h-8" />
        </button>
      </div>

      <AIAgent 
        isOpen={isAgentOpen}
        onClose={() => setIsAgentOpen(false)}
        messages={agentMessages}
        onSendMessage={handleSendMessageToAgent}
        isLoading={isAgentLoading}
      />
    </div>
  );
};

export default App;
