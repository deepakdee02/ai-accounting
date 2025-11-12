import React, { useMemo } from 'react';
import type { Voucher, Ledger, SalesPurchaseVoucher } from '../src/types';
import Icon from './Icon';

interface DashboardPageProps {
  companyName: string;
  vouchers: Voucher[];
  ledgers: Ledger[];
}

const StatCard: React.FC<{ title: string; value: string; icon: React.ReactElement; color: string }> = ({ title, value, icon, color }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200">
        <div className={`w-12 h-12 flex items-center justify-center rounded-xl ${color} mb-4`}>
            {icon}
        </div>
        <div>
            <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
        </div>
    </div>
);

const MonthlyActivityChart: React.FC<{ data: { month: string; sales: number; purchases: number }[] }> = ({ data }) => {
    const width = 600;
    const height = 300;
    const padding = 60;

    const maxVal = Math.max(...data.map(d => d.sales), ...data.map(d => d.purchases)) || 1;

    const points = data.map((d, i) => {
        const x = padding + (i * (width - 2 * padding)) / (data.length - 1 || 1);
        const ySales = height - padding - (d.sales / maxVal) * (height - 2 * padding);
        const yPurchases = height - padding - (d.purchases / maxVal) * (height - 2 * padding);
        return { x, ySales, yPurchases, month: d.month, sales: d.sales, purchases: d.purchases };
    });

    const salesPath = points.length > 1 ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.ySales}`).join(' ') : '';
    const purchasesPath = points.length > 1 ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yPurchases}`).join(' ') : '';

    return (
        <div className="relative w-full overflow-x-auto">
            <svg width={width} height={height} className="w-full h-auto">
                {/* Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map(ratio => (
                    <React.Fragment key={ratio}>
                        <line
                            x1={padding}
                            y1={height - padding - ratio * (height - 2 * padding)}
                            x2={width - padding}
                            y2={height - padding - ratio * (height - 2 * padding)}
                            stroke="#f1f5f9"
                            strokeWidth="1"
                            strokeDasharray="3,3"
                        />
                        {/* Y-axis labels */}
                        <text
                            x={padding - 10}
                            y={height - padding - ratio * (height - 2 * padding) + 4}
                            textAnchor="end"
                            className="text-xs fill-gray-500"
                        >
                            ₹{((ratio * maxVal) / 1000).toFixed(0)}k
                        </text>
                    </React.Fragment>
                ))}

                {/* Sales line */}
                {salesPath && <path d={salesPath} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
                {/* Purchases line */}
                {purchasesPath && <path d={purchasesPath} fill="none" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}

                {/* Data points */}
                {points.map((p, i) => (
                    <React.Fragment key={i}>
                        <circle cx={p.x} cy={p.ySales} r="4" fill="#3b82f6" stroke="white" strokeWidth="2" />
                        <circle cx={p.x} cy={p.yPurchases} r="4" fill="#ef4444" stroke="white" strokeWidth="2" />
                    </React.Fragment>
                ))}

                {/* X-axis labels */}
                {points.map((p, i) => (
                    <text key={i} x={p.x} y={height - 20} textAnchor="middle" className="text-xs fill-gray-600 font-medium">
                        {p.month}
                    </text>
                ))}
            </svg>

            {/* Legend */}
            <div className="flex justify-center items-center space-x-6 mt-6">
                <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
                    <span className="text-sm text-gray-600 font-medium">Sales</span>
                </div>
                <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                    <span className="text-sm text-gray-600 font-medium">Purchases</span>
                </div>
            </div>
        </div>
    );
};

const DashboardPage: React.FC<DashboardPageProps> = ({ companyName, vouchers, ledgers }) => {
    
    const { totalSales, totalPurchases, totalReceivables, totalPayables } = useMemo(() => {
        let totalSales = 0;
        let totalPurchases = 0;
        const accountBalances: { [key: string]: number } = {};

        ledgers.forEach(l => accountBalances[l.name] = 0);

        vouchers.forEach(v => {
            switch(v.type) {
                case 'Sales':
                    totalSales += v.total;
                    accountBalances[v.party] = (accountBalances[v.party] || 0) + v.total;
                    break;
                case 'Purchase':
                    totalPurchases += v.total;
                    accountBalances[v.party] = (accountBalances[v.party] || 0) - v.total;
                    break;
                case 'Receipt':
                    accountBalances[v.party] = (accountBalances[v.party] || 0) - v.amount;
                    break;
                case 'Payment':
                    accountBalances[v.party] = (accountBalances[v.party] || 0) + v.amount;
                    break;
            }
        });

        const sundryDebtorLedgers = ledgers.filter(l => l.group === 'Sundry Debtors').map(l => l.name);
        const sundryCreditorLedgers = ledgers.filter(l => l.group === 'Sundry Creditors').map(l => l.name);

        const totalReceivables = sundryDebtorLedgers.reduce((acc, l) => acc + (accountBalances[l] > 0 ? accountBalances[l] : 0), 0);
        const totalPayables = sundryCreditorLedgers.reduce((acc, l) => acc + (accountBalances[l] < 0 ? -accountBalances[l] : 0), 0);

        return { totalSales, totalPurchases, totalReceivables, totalPayables };
    }, [vouchers, ledgers]);

    const chartData = useMemo(() => {
        const monthlyData: { [key: string]: { sales: number; purchases: number } } = {};
        const salesAndPurchases = vouchers.filter(v => v.type === 'Sales' || v.type === 'Purchase') as SalesPurchaseVoucher[];

        salesAndPurchases.forEach(v => {
            const month = new Date(v.date).toLocaleString('default', { month: 'short', year: '2-digit' });
            if (!monthlyData[month]) {
                monthlyData[month] = { sales: 0, purchases: 0 };
            }
            if (v.type === 'Sales') monthlyData[month].sales += v.total;
            else monthlyData[month].purchases += v.total;
        });

        // Sort data chronologically
        const sortedMonths = Object.keys(monthlyData).sort((a, b) => {
            const [monA, yearA] = a.split(' ');
            const [monB, yearB] = b.split(' ');
            return new Date(`1 ${monA} ${yearA}`) > new Date(`1 ${monB} ${yearB}`) ? 1 : -1;
        }).slice(-6); // Last 6 months

        const data = sortedMonths.map(month => ({
            month,
            ...monthlyData[month]
        }));

        // Handle empty data case - provide fallback data to prevent rendering issues
        if (data.length === 0) {
            return [
                { month: 'Jan 25', sales: 0, purchases: 0 },
                { month: 'Feb 25', sales: 0, purchases: 0 },
                { month: 'Mar 25', sales: 0, purchases: 0 }
            ];
        }

        return data;

    }, [vouchers]);
    
    const recentVouchers = vouchers.slice(0, 5);

    return (
        <div className="bg-gray-50 min-h-screen p-6">
            <h2 className="text-3xl font-bold text-gray-900 mb-8">Dashboard</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard title="Total Sales" value={`₹${(totalSales / 1000).toFixed(1)}k`} icon={<Icon name="arrow-up-right" className="w-6 h-6 text-green-600" />} color="bg-green-100" />
                <StatCard title="Total Purchases" value={`₹${(totalPurchases / 1000).toFixed(1)}k`} icon={<Icon name="arrow-down-left" className="w-6 h-6 text-red-600" />} color="bg-red-100" />
                <StatCard title="Receivables" value={`₹${(totalReceivables / 1000).toFixed(1)}k`} icon={<Icon name="users" className="w-6 h-6 text-blue-600" />} color="bg-blue-100" />
                <StatCard title="Payables" value={`₹${(totalPayables / 1000).toFixed(1)}k`} icon={<Icon name="wallet" className="w-6 h-6 text-orange-600" />} color="bg-orange-100" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-3 bg-white p-8 rounded-xl shadow-sm border border-gray-200">
                    <h3 className="text-xl font-bold text-gray-900 mb-6">Monthly Activity</h3>
                    <MonthlyActivityChart data={chartData} />
                </div>
                <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
                    <h3 className="text-xl font-bold text-gray-900 mb-6">Recent Transactions</h3>
                    <ul className="space-y-4">
                        {recentVouchers.map(v => (
                            <li key={v.id} className="flex justify-between items-center py-3 border-b border-gray-100 last:border-b-0">
                                <div className="flex-1">
                                    <p className="font-semibold text-gray-900 text-sm">{v.type}</p>
                                    <p className="text-xs text-gray-500 mt-1 truncate">
                                        {'party' in v ? v.party : 'narration' in v && v.narration ? v.narration.substring(0, 25) + '...' : v.type}
                                    </p>
                                </div>
                                <span className="font-mono font-bold text-gray-900 text-sm ml-4">
                                    ₹{('total' in v ? v.total : 'amount' in v ? v.amount : 0).toFixed(2)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default DashboardPage;
