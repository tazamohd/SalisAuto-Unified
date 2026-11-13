import type { FeatureDef } from '../types'

/** Feature-map definitions — Accounting & finance, warranty & contracts,
 *  marketing, communications, compliance and franchise.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const FINANCE_COMPLIANCE_DEFS: readonly FeatureDef[] = [
  {
    id: '146',
    route: '/general-ledger',
    title: 'General Ledger',
    subtitle: 'Complete record of all financial transactions',
    icon: 'BookOpen',
    stats: [
      { label: 'Entries', value: 0, caption: 'This period', highlight: true },
      { label: 'Debits', value: '0.00 SAR', caption: 'Total', tone: 'info' },
      { label: 'Credits', value: '0.00 SAR', caption: 'Total', tone: 'info' },
      { label: 'Unposted', value: 0, caption: 'Draft entries', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Ledger Entries',
        searchable: true,
        columns: ['Date', 'Reference', 'Account', 'Debit', 'Credit', 'Balance'],
        empty: { icon: 'BookOpen', title: 'No ledger entries' },
      },
    ],
  },
  {
    id: '148',
    route: '/trial-balance',
    title: 'Trial Balance',
    subtitle: 'Summary of all account balances for reconciliation',
    icon: 'Scale',
    stats: [
      { label: 'Total Debits', value: '0.00 SAR', caption: 'All accounts', highlight: true },
      { label: 'Total Credits', value: '0.00 SAR', caption: 'All accounts', tone: 'info' },
      { label: 'Difference', value: '0.00 SAR', caption: 'Should be zero' },
      { label: 'Accounts', value: 0, caption: 'With balances' },
    ],
    sections: [
      {
        title: 'Account Balances',
        searchable: true,
        columns: ['Account', 'Code', 'Debit', 'Credit'],
        empty: { icon: 'Scale', title: 'No account balances to show' },
      },
    ],
  },
  {
    id: '149',
    route: '/balance-sheet',
    title: 'Balance Sheet',
    subtitle: 'Assets, liabilities and equity at a point in time',
    icon: 'FileSpreadsheet',
    stats: [
      { label: 'Total Assets', value: '0.00 SAR', caption: 'Current', highlight: true },
      { label: 'Total Liabilities', value: '0.00 SAR', caption: 'Current', tone: 'warning' },
      { label: 'Equity', value: '0.00 SAR', caption: 'Net worth', tone: 'info' },
      { label: 'As Of', value: '—', caption: 'Report date' },
    ],
    sections: [
      {
        title: 'Balance Sheet',
        columns: ['Category', 'Account', 'Amount'],
        empty: { icon: 'FileSpreadsheet', title: 'No balance sheet data' },
      },
    ],
  },
  {
    id: '150',
    route: '/income-statement',
    title: 'Income Statement',
    subtitle: 'Revenue, expenses and net income for a period',
    icon: 'TrendingUp',
    stats: [
      { label: 'Revenue', value: '0.00 SAR', caption: 'This period', highlight: true },
      { label: 'Expenses', value: '0.00 SAR', caption: 'This period', tone: 'warning' },
      { label: 'Net Income', value: '0.00 SAR', caption: 'Profit/Loss', tone: 'info' },
      { label: 'Margin', value: '0%', caption: 'Net margin' },
    ],
    sections: [
      {
        title: 'Income Statement',
        columns: ['Category', 'Item', 'Amount'],
        empty: { icon: 'TrendingUp', title: 'No income data for this period' },
      },
    ],
  },
  {
    id: '151',
    route: '/cash-flow-statement',
    title: 'Cash Flow Statement',
    subtitle: 'Cash inflows and outflows by activity type',
    icon: 'ArrowDownUp',
    stats: [
      { label: 'Operating', value: '0.00 SAR', caption: 'Cash flow', highlight: true },
      { label: 'Investing', value: '0.00 SAR', caption: 'Cash flow', tone: 'info' },
      { label: 'Financing', value: '0.00 SAR', caption: 'Cash flow' },
      { label: 'Net Change', value: '0.00 SAR', caption: 'Total' },
    ],
    sections: [
      {
        title: 'Cash Flow Details',
        columns: ['Activity', 'Category', 'Inflow', 'Outflow', 'Net'],
        empty: { icon: 'ArrowDownUp', title: 'No cash flow data' },
      },
    ],
  },
  {
    id: '152',
    route: '/accounts-receivable',
    title: 'Accounts Receivable',
    subtitle: 'Outstanding customer balances and collections',
    icon: 'HandCoins',
    stats: [
      { label: 'Total Receivable', value: '0.00 SAR', caption: 'Outstanding', highlight: true },
      { label: 'Current', value: '0.00 SAR', caption: 'Within terms', tone: 'info' },
      { label: 'Overdue', value: '0.00 SAR', caption: 'Past due', tone: 'warning' },
      { label: 'Collected', value: '0.00 SAR', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Receivables',
        searchable: true,
        columns: ['Customer', 'Invoice', 'Amount', 'Due Date', 'Age', 'Status'],
        empty: { icon: 'HandCoins', title: 'No outstanding receivables' },
      },
    ],
  },
  {
    id: '153',
    route: '/accounts-payable',
    title: 'Accounts Payable',
    subtitle: 'Outstanding supplier balances and payment scheduling',
    icon: 'CreditCard',
    stats: [
      { label: 'Total Payable', value: '0.00 SAR', caption: 'Outstanding', highlight: true },
      { label: 'Due This Week', value: '0.00 SAR', caption: 'Upcoming', tone: 'warning' },
      { label: 'Paid', value: '0.00 SAR', caption: 'This month', tone: 'info' },
      { label: 'Overdue', value: '0.00 SAR', caption: 'Past terms' },
    ],
    sections: [
      {
        title: 'Payables',
        searchable: true,
        columns: ['Supplier', 'Invoice', 'Amount', 'Due Date', 'Age', 'Status'],
        empty: { icon: 'CreditCard', title: 'No outstanding payables' },
      },
    ],
  },
  {
    id: '154',
    route: '/bank-account-management',
    title: 'Bank Account Management',
    subtitle: 'Manage bank accounts and view balances',
    icon: 'Landmark',
    action: { label: 'Add Account', icon: 'Plus' },
    stats: [
      { label: 'Total Balance', value: '0.00 SAR', caption: 'All accounts', highlight: true },
      { label: 'Accounts', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Unreconciled', value: 0, caption: 'Transactions', tone: 'warning' },
      { label: 'Last Sync', value: '—', caption: 'Bank feed' },
    ],
    sections: [
      {
        title: 'Bank Accounts',
        columns: ['Bank', 'Account', 'Currency', 'Balance', 'Last Transaction'],
        empty: { icon: 'Landmark', title: 'No bank accounts configured' },
      },
    ],
  },
  {
    id: '155',
    route: '/budget-management',
    title: 'Budget Management',
    subtitle: 'Budget planning, tracking and variance analysis',
    icon: 'PiggyBank',
    action: { label: 'New Budget', icon: 'Plus' },
    stats: [
      { label: 'Budgets', value: 0, caption: 'Active', highlight: true },
      { label: 'Spent', value: '0.00 SAR', caption: 'Of allocated', tone: 'info' },
      { label: 'Over Budget', value: 0, caption: 'Categories', tone: 'warning' },
      { label: 'Remaining', value: '0.00 SAR', caption: 'Available' },
    ],
    sections: [
      {
        title: 'Budget Summary',
        searchable: true,
        columns: ['Category', 'Budget', 'Actual', 'Variance', 'Status'],
        empty: { icon: 'PiggyBank', title: 'No budgets configured' },
      },
    ],
  },
  {
    id: '156',
    route: '/capital-management',
    title: 'Capital Management',
    subtitle: 'Capital investments and asset allocation',
    icon: 'TrendingUp',
    stats: [
      { label: 'Total Capital', value: '0.00 SAR', caption: 'Invested', highlight: true },
      { label: 'Active Projects', value: 0, caption: 'Capital projects', tone: 'info' },
      { label: 'ROI', value: '0%', caption: 'Average return' },
      { label: 'Pending Approval', value: 0, caption: 'CapEx requests', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Capital Projects',
        columns: ['Project', 'Budget', 'Spent', 'ROI', 'Status'],
        empty: { icon: 'TrendingUp', title: 'No capital projects' },
      },
    ],
  },
  {
    id: '157',
    route: '/assets-management',
    title: 'Assets Management',
    subtitle: 'Fixed and current asset tracking with depreciation',
    icon: 'Box',
    action: { label: 'Add Asset', icon: 'Plus' },
    stats: [
      { label: 'Total Assets', value: '0.00 SAR', caption: 'Book value', highlight: true },
      { label: 'Fixed Assets', value: 0, caption: 'Items', tone: 'info' },
      { label: 'Depreciation', value: '0.00 SAR', caption: 'This year' },
      { label: 'Disposed', value: 0, caption: 'This year', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Asset Register',
        searchable: true,
        columns: ['Asset', 'Category', 'Purchase Value', 'Book Value', 'Status'],
        empty: { icon: 'Box', title: 'No assets registered' },
      },
    ],
  },
  {
    id: '158',
    route: '/liabilities-management',
    title: 'Liabilities Management',
    subtitle: 'Track loans, credit lines and other obligations',
    icon: 'AlertTriangle',
    stats: [
      { label: 'Total Liabilities', value: '0.00 SAR', caption: 'Outstanding', highlight: true },
      { label: 'Current', value: '0.00 SAR', caption: 'Due within 1 year', tone: 'warning' },
      { label: 'Long-Term', value: '0.00 SAR', caption: 'Due after 1 year', tone: 'info' },
      { label: 'Next Payment', value: '—', caption: 'Upcoming' },
    ],
    sections: [
      {
        title: 'Liabilities',
        columns: ['Type', 'Creditor', 'Amount', 'Due Date', 'Status'],
        empty: { icon: 'AlertTriangle', title: 'No liabilities recorded' },
      },
    ],
  },
  {
    id: '159',
    route: '/equity-management',
    title: 'Equity Management',
    subtitle: 'Owner equity, capital contributions and withdrawals',
    icon: 'Coins',
    stats: [
      { label: 'Total Equity', value: '0.00 SAR', caption: 'Net worth', highlight: true },
      { label: 'Contributions', value: '0.00 SAR', caption: 'This year', tone: 'info' },
      { label: 'Withdrawals', value: '0.00 SAR', caption: 'This year' },
      { label: 'Partners', value: 0, caption: 'Active' },
    ],
    sections: [
      {
        title: 'Equity Transactions',
        columns: ['Date', 'Partner', 'Type', 'Amount', 'Notes'],
        empty: { icon: 'Coins', title: 'No equity transactions' },
      },
    ],
  },
  {
    id: '160',
    route: '/retained-earnings',
    title: 'Retained Earnings',
    subtitle: 'Accumulated profits retained in the business',
    icon: 'Vault',
    stats: [
      { label: 'Retained Earnings', value: '0.00 SAR', caption: 'Cumulative', highlight: true },
      { label: 'This Year', value: '0.00 SAR', caption: 'Net income', tone: 'info' },
      { label: 'Distributions', value: '0.00 SAR', caption: 'Paid out' },
      { label: 'Reserves', value: '0.00 SAR', caption: 'Set aside' },
    ],
    sections: [
      {
        title: 'Earnings History',
        columns: ['Year', 'Net Income', 'Distributions', 'Retained'],
        empty: { icon: 'Vault', title: 'No earnings history' },
      },
    ],
  },
  {
    id: '161',
    route: '/cost-centers',
    title: 'Cost Centers',
    subtitle: 'Track costs by department, branch or project',
    icon: 'FolderTree',
    action: { label: 'Add Cost Center', icon: 'Plus' },
    stats: [
      { label: 'Cost Centers', value: 0, caption: 'Active', highlight: true },
      { label: 'Total Costs', value: '0.00 SAR', caption: 'This period', tone: 'info' },
      { label: 'Over Budget', value: 0, caption: 'Centers', tone: 'warning' },
      { label: 'Unallocated', value: '0.00 SAR', caption: 'Needs assignment' },
    ],
    sections: [
      {
        title: 'Cost Centers',
        searchable: true,
        columns: ['Center', 'Budget', 'Actual', 'Variance', 'Status'],
        empty: { icon: 'FolderTree', title: 'No cost centers defined' },
      },
    ],
  },
  {
    id: '162',
    route: '/loss-account',
    title: 'Loss Account',
    subtitle: 'Track and categorise business losses',
    icon: 'TrendingDown',
    stats: [
      { label: 'Total Losses', value: '0.00 SAR', caption: 'This year', highlight: true },
      { label: 'Write-Offs', value: 0, caption: 'Items', tone: 'warning' },
      { label: 'Bad Debt', value: '0.00 SAR', caption: 'Uncollectable' },
      { label: 'Insurance Claims', value: 0, caption: 'Filed' },
    ],
    sections: [
      {
        title: 'Loss Register',
        columns: ['Date', 'Category', 'Description', 'Amount', 'Status'],
        empty: { icon: 'TrendingDown', title: 'No losses recorded' },
      },
    ],
  },
  {
    id: '163',
    route: '/partners-current-account',
    title: 'Partners Current Account',
    subtitle: 'Partner drawings, contributions and running balances',
    icon: 'Users',
    stats: [
      { label: 'Partners', value: 0, caption: 'Active', highlight: true },
      { label: 'Net Balance', value: '0.00 SAR', caption: 'All partners', tone: 'info' },
      { label: 'Drawings', value: '0.00 SAR', caption: 'This year' },
      { label: 'Contributions', value: '0.00 SAR', caption: 'This year' },
    ],
    sections: [
      {
        title: 'Partner Accounts',
        columns: ['Partner', 'Contributions', 'Drawings', 'Balance'],
        empty: { icon: 'Users', title: 'No partner accounts' },
      },
    ],
  },
  {
    id: '164',
    route: '/expense-tracking',
    title: 'Expense Tracking',
    subtitle: 'Track and categorise daily business expenses',
    icon: 'Receipt',
    action: { label: 'Add Expense', icon: 'Plus' },
    stats: [
      { label: 'This Month', value: '0.00 SAR', caption: 'Total expenses', highlight: true },
      { label: 'Pending Approval', value: 0, caption: 'Awaiting', tone: 'warning' },
      { label: 'Reimbursable', value: '0.00 SAR', caption: 'Employee claims', tone: 'info' },
      { label: 'Categories', value: 0, caption: 'Used this month' },
    ],
    sections: [
      {
        title: 'Recent Expenses',
        searchable: true,
        columns: ['Date', 'Category', 'Description', 'Amount', 'Paid By', 'Status'],
        empty: { icon: 'Receipt', title: 'No expenses recorded' },
      },
    ],
  },
  {
    id: '165',
    route: '/expenses-management',
    title: 'Expenses Management',
    subtitle: 'Comprehensive expense management with policies and limits',
    icon: 'Wallet',
    stats: [
      { label: 'Total Budget', value: '0.00 SAR', caption: 'Allocated', highlight: true },
      { label: 'Spent', value: '0.00 SAR', caption: 'This period', tone: 'info' },
      { label: 'Over Budget', value: 0, caption: 'Departments', tone: 'warning' },
      { label: 'Claims Pending', value: 0, caption: 'Awaiting review' },
    ],
    sections: [
      {
        title: 'Expense Reports',
        searchable: true,
        columns: ['Employee', 'Department', 'Amount', 'Submitted', 'Status'],
        empty: { icon: 'Wallet', title: 'No expense reports' },
      },
    ],
  },
  {
    id: '166',
    route: '/sales-management',
    title: 'Sales Management',
    subtitle: 'Track sales targets, performance and commissions',
    icon: 'ShoppingCart',
    stats: [
      { label: 'Revenue', value: '0.00 SAR', caption: 'This month', highlight: true },
      { label: 'Target', value: '0.00 SAR', caption: 'Monthly goal', tone: 'info' },
      { label: 'Achievement', value: '0%', caption: 'Of target' },
      { label: 'Avg Ticket', value: '0.00 SAR', caption: 'Per sale' },
    ],
    sections: [
      {
        title: 'Sales Performance',
        searchable: true,
        columns: ['Advisor', 'Sales', 'Revenue', 'Target', 'Achievement'],
        empty: { icon: 'ShoppingCart', title: 'No sales data' },
      },
    ],
  },
  {
    id: '167',
    route: '/accounting-integration',
    title: 'Accounting Integration',
    subtitle: 'Connect to external accounting systems',
    icon: 'Plug',
    stats: [
      { label: 'Integrations', value: 0, caption: 'Connected', highlight: true },
      { label: 'Synced Records', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Sync Errors', value: 0, caption: 'Failed', tone: 'warning' },
      { label: 'Last Sync', value: '—', caption: 'Timestamp' },
    ],
    sections: [
      {
        title: 'Connected Systems',
        columns: ['System', 'Type', 'Records Synced', 'Last Sync', 'Status'],
        empty: { icon: 'Plug', title: 'No accounting integrations configured' },
      },
    ],
  },
  {
    id: '168',
    route: '/financial-settings',
    title: 'Financial Settings',
    subtitle: 'Configure currencies, fiscal year and accounting policies',
    icon: 'Settings',
    stats: [
      { label: 'Fiscal Year', value: '—', caption: 'Current', highlight: true },
      { label: 'Currencies', value: 0, caption: 'Enabled', tone: 'info' },
      { label: 'Tax Rates', value: 0, caption: 'Configured' },
      { label: 'Payment Methods', value: 0, caption: 'Active' },
    ],
    sections: [
      {
        title: 'Configuration',
        columns: ['Setting', 'Value', 'Last Changed'],
        empty: { icon: 'Settings', title: 'Financial settings not configured' },
      },
    ],
  },
  {
    id: '169',
    route: '/warranty-management',
    title: 'Warranty Management',
    subtitle: 'Track warranty claims and coverage for vehicles and parts',
    icon: 'ShieldCheck',
    action: { label: 'New Claim', icon: 'Plus' },
    stats: [
      { label: 'Active Warranties', value: 0, caption: 'Covered items', highlight: true },
      { label: 'Open Claims', value: 0, caption: 'In progress', tone: 'info' },
      { label: 'Expiring Soon', value: 0, caption: 'Within 30 days', tone: 'warning' },
      { label: 'Claims Value', value: '0.00 SAR', caption: 'This year' },
    ],
    sections: [
      {
        title: 'Warranty Claims',
        searchable: true,
        columns: ['Claim', 'Vehicle', 'Part', 'Provider', 'Amount', 'Status'],
        empty: { icon: 'ShieldCheck', title: 'No warranty claims' },
      },
    ],
  },
  {
    id: '170',
    route: '/contract-management',
    title: 'Contract Management',
    subtitle: 'Service contracts, SLAs and renewal tracking',
    icon: 'FileSignature',
    action: { label: 'New Contract', icon: 'Plus' },
    stats: [
      { label: 'Active Contracts', value: 0, caption: 'In force', highlight: true },
      { label: 'Expiring', value: 0, caption: 'Within 30 days', tone: 'warning' },
      { label: 'Revenue', value: '0.00 SAR', caption: 'Monthly recurring', tone: 'info' },
      { label: 'Renewal Rate', value: '0%', caption: 'This year' },
    ],
    sections: [
      {
        title: 'Contracts',
        searchable: true,
        columns: ['Contract', 'Customer', 'Type', 'Value', 'Expires', 'Status'],
        empty: { icon: 'FileSignature', title: 'No contracts' },
      },
    ],
  },
  {
    id: '171',
    route: '/insurance-claims',
    title: 'Insurance Claims',
    subtitle: 'Manage insurance claims and repair authorisations',
    icon: 'Shield',
    action: { label: 'New Claim', icon: 'Plus' },
    stats: [
      { label: 'Open Claims', value: 0, caption: 'In progress', highlight: true },
      { label: 'Awaiting Auth', value: 0, caption: 'Pending insurer', tone: 'warning' },
      { label: 'Approved', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Claim Value', value: '0.00 SAR', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Insurance Claims',
        searchable: true,
        columns: ['Claim', 'Customer', 'Vehicle', 'Insurer', 'Amount', 'Status'],
        empty: { icon: 'Shield', title: 'No insurance claims' },
      },
    ],
  },
  {
    id: '172',
    route: '/marketing-hub',
    title: 'Marketing Hub',
    subtitle: 'Central dashboard for all marketing activities',
    icon: 'Megaphone',
    stats: [
      { label: 'Active Campaigns', value: 0, caption: 'Running', highlight: true },
      { label: 'Reach', value: 0, caption: 'Contacts this month', tone: 'info' },
      { label: 'Conversions', value: 0, caption: 'This month' },
      { label: 'ROI', value: '0%', caption: 'Campaign average' },
    ],
    sections: [
      {
        title: 'Campaign Overview',
        columns: ['Campaign', 'Channel', 'Reach', 'Conversions', 'Status'],
        empty: { icon: 'Megaphone', title: 'No marketing campaigns' },
      },
    ],
  },
  {
    id: '173',
    route: '/marketing-automation',
    title: 'Marketing Automation',
    subtitle: 'Automated workflows for customer engagement',
    icon: 'Zap',
    action: { label: 'New Workflow', icon: 'Plus' },
    stats: [
      { label: 'Active Workflows', value: 0, caption: 'Running', highlight: true },
      { label: 'Contacts Engaged', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Emails Sent', value: 0, caption: 'Automated' },
      { label: 'Conversion Rate', value: '0%', caption: 'Average' },
    ],
    sections: [
      {
        title: 'Automation Workflows',
        searchable: true,
        columns: ['Workflow', 'Trigger', 'Contacts', 'Conversions', 'Status'],
        empty: { icon: 'Zap', title: 'No automation workflows configured' },
      },
    ],
  },
  {
    id: '174',
    route: '/email-marketing-campaigns',
    title: 'Email Marketing Campaigns',
    subtitle: 'Create and manage email campaigns',
    icon: 'Mail',
    action: { label: 'New Campaign', icon: 'Plus' },
    stats: [
      { label: 'Campaigns', value: 0, caption: 'Active', highlight: true },
      { label: 'Sent', value: 0, caption: 'Emails this month', tone: 'info' },
      { label: 'Open Rate', value: '0%', caption: 'Average' },
      { label: 'Click Rate', value: '0%', caption: 'Average' },
    ],
    sections: [
      {
        title: 'Campaigns',
        searchable: true,
        columns: ['Campaign', 'Audience', 'Sent', 'Opens', 'Clicks', 'Status'],
        empty: { icon: 'Mail', title: 'No email campaigns' },
      },
    ],
  },
  {
    id: '175',
    route: '/social-media-integration',
    title: 'Social Media Integration',
    subtitle: 'Connect and post to social media platforms',
    icon: 'Share2',
    stats: [
      { label: 'Connected', value: 0, caption: 'Platforms', highlight: true },
      { label: 'Posts', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Engagement', value: 0, caption: 'Interactions' },
      { label: 'Scheduled', value: 0, caption: 'Pending posts' },
    ],
    sections: [
      {
        title: 'Connected Platforms',
        columns: ['Platform', 'Account', 'Followers', 'Posts', 'Status'],
        empty: { icon: 'Share2', title: 'No social media accounts connected' },
      },
    ],
  },
  {
    id: '176',
    route: '/social-media-monitoring',
    title: 'Social Media Monitoring',
    subtitle: 'Track mentions, reviews and sentiment across platforms',
    icon: 'Eye',
    stats: [
      { label: 'Mentions', value: 0, caption: 'This week', highlight: true },
      { label: 'Positive', value: '0%', caption: 'Sentiment', tone: 'info' },
      { label: 'Negative', value: 0, caption: 'Needs response', tone: 'warning' },
      { label: 'Response Rate', value: '0%', caption: 'Average' },
    ],
    sections: [
      {
        title: 'Recent Mentions',
        columns: ['Platform', 'Author', 'Content', 'Sentiment', 'Date'],
        empty: { icon: 'Eye', title: 'No mentions detected' },
      },
    ],
  },
  {
    id: '177',
    route: '/google-my-business',
    title: 'Google My Business',
    subtitle: 'Manage Google Business Profile listings and reviews',
    icon: 'MapPin',
    stats: [
      { label: 'Listings', value: 0, caption: 'Active', highlight: true },
      { label: 'Reviews', value: 0, caption: 'Total', tone: 'info' },
      { label: 'Avg Rating', value: '0.0', caption: 'Stars' },
      { label: 'Unresponded', value: 0, caption: 'Reviews', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Listings',
        columns: ['Location', 'Rating', 'Reviews', 'Views', 'Status'],
        empty: { icon: 'MapPin', title: 'No Google Business listings connected' },
      },
    ],
  },
  {
    id: '179',
    route: '/chat',
    title: 'Chat',
    subtitle: 'Internal team messaging and communication',
    icon: 'MessageSquare',
    stats: [
      { label: 'Unread', value: 0, caption: 'Messages', highlight: true },
      { label: 'Conversations', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Channels', value: 0, caption: 'Joined' },
      { label: 'Online', value: 0, caption: 'Team members' },
    ],
    sections: [
      {
        title: 'Recent Conversations',
        columns: ['Conversation', 'Last Message', 'From', 'Time'],
        empty: { icon: 'MessageSquare', title: 'No conversations yet' },
      },
    ],
  },
  {
    id: '180',
    route: '/support-chat-dashboard',
    title: 'Support Chat Dashboard',
    subtitle: 'Live chat support for customers and portal users',
    icon: 'HeadphonesIcon',
    stats: [
      { label: 'Active Chats', value: 0, caption: 'Live now', highlight: true },
      { label: 'Waiting', value: 0, caption: 'In queue', tone: 'warning' },
      { label: 'Resolved Today', value: 0, caption: 'Closed', tone: 'info' },
      { label: 'Avg Response', value: '0m', caption: 'First reply' },
    ],
    sections: [
      {
        title: 'Chat Queue',
        columns: ['Customer', 'Subject', 'Waiting', 'Agent', 'Status'],
        empty: { icon: 'HeadphonesIcon', title: 'No active support chats' },
      },
    ],
  },
  {
    id: '181',
    route: '/notifications',
    title: 'Notifications',
    subtitle: 'System notifications and alert preferences',
    icon: 'Bell',
    stats: [
      { label: 'Unread', value: 0, caption: 'Notifications', highlight: true },
      { label: 'Today', value: 0, caption: 'Received', tone: 'info' },
      { label: 'Action Required', value: 0, caption: 'Pending', tone: 'warning' },
      { label: 'This Week', value: 0, caption: 'Total' },
    ],
    sections: [
      {
        title: 'All Notifications',
        columns: ['Type', 'Message', 'From', 'Time', 'Status'],
        empty: { icon: 'Bell', title: 'No notifications' },
      },
    ],
  },
  {
    id: '182',
    route: '/compliance-management',
    title: 'Compliance Management',
    subtitle: 'Regulatory compliance tracking and audit readiness',
    icon: 'ShieldCheck',
    stats: [
      { label: 'Compliance Score', value: '0%', caption: 'Overall', highlight: true },
      { label: 'Open Items', value: 0, caption: 'Non-compliant', tone: 'warning' },
      { label: 'Upcoming Audits', value: 0, caption: 'Scheduled', tone: 'info' },
      { label: 'Last Audit', value: '—', caption: 'Date' },
    ],
    sections: [
      {
        title: 'Compliance Items',
        searchable: true,
        columns: ['Regulation', 'Area', 'Status', 'Due Date', 'Owner'],
        empty: { icon: 'ShieldCheck', title: 'No compliance items configured' },
      },
    ],
  },
  {
    id: '183',
    route: '/zatca-settings',
    title: 'ZATCA Settings',
    subtitle: 'ZATCA e-invoicing compliance configuration',
    icon: 'FileCheck',
    stats: [
      { label: 'Status', value: '—', caption: 'Integration', highlight: true },
      { label: 'Invoices Submitted', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Rejected', value: 0, caption: 'Needs correction', tone: 'warning' },
      { label: 'Last Submission', value: '—', caption: 'Date' },
    ],
    sections: [
      {
        title: 'ZATCA Configuration',
        columns: ['Setting', 'Value', 'Status'],
        empty: { icon: 'FileCheck', title: 'ZATCA integration not configured' },
      },
    ],
  },
  {
    id: '184',
    route: '/vat-settings',
    title: 'VAT Settings',
    subtitle: 'VAT rates, exemptions and return configuration',
    icon: 'Percent',
    stats: [
      { label: 'Standard Rate', value: '15%', caption: 'Current', highlight: true },
      { label: 'Exempt Items', value: 0, caption: 'Configured', tone: 'info' },
      { label: 'Next Return', value: '—', caption: 'Due date' },
      { label: 'VAT Collected', value: '0.00 SAR', caption: 'This period' },
    ],
    sections: [
      {
        title: 'VAT Configuration',
        columns: ['Category', 'Rate', 'Items', 'Status'],
        empty: { icon: 'Percent', title: 'VAT settings not configured' },
      },
    ],
  },
  {
    id: '185',
    route: '/zakat-settings',
    title: 'Zakat Settings',
    subtitle: 'Zakat calculation rules and payment tracking',
    icon: 'Heart',
    stats: [
      { label: 'Zakat Due', value: '0.00 SAR', caption: 'Estimated', highlight: true },
      { label: 'Paid', value: '0.00 SAR', caption: 'This year', tone: 'info' },
      { label: 'Next Due', value: '—', caption: 'Filing date' },
      { label: 'Assets Base', value: '0.00 SAR', caption: 'Zakatable' },
    ],
    sections: [
      {
        title: 'Zakat Configuration',
        columns: ['Setting', 'Value', 'Last Updated'],
        empty: { icon: 'Heart', title: 'Zakat settings not configured' },
      },
    ],
  },
  {
    id: '186',
    route: '/safety-incidents',
    title: 'Safety Incidents',
    subtitle: 'Workplace safety incident reporting and tracking',
    icon: 'AlertOctagon',
    action: { label: 'Report Incident', icon: 'Plus' },
    stats: [
      { label: 'Open Incidents', value: 0, caption: 'Under investigation', highlight: true },
      { label: 'This Month', value: 0, caption: 'Reported', tone: 'warning' },
      { label: 'Days Without', value: 0, caption: 'Since last incident', tone: 'info' },
      { label: 'Resolved', value: 0, caption: 'This year' },
    ],
    sections: [
      {
        title: 'Incident Log',
        searchable: true,
        columns: ['Date', 'Type', 'Location', 'Severity', 'Status'],
        empty: { icon: 'AlertOctagon', title: 'No safety incidents reported' },
      },
    ],
  },
  {
    id: '187',
    route: '/environmental-compliance',
    title: 'Environmental Compliance',
    subtitle: 'Waste management, emissions and environmental standards',
    icon: 'Leaf',
    stats: [
      { label: 'Compliance Score', value: '0%', caption: 'Environmental', highlight: true },
      { label: 'Waste Disposed', value: '0kg', caption: 'This month', tone: 'info' },
      { label: 'Open Issues', value: 0, caption: 'Non-compliant', tone: 'warning' },
      { label: 'Next Inspection', value: '—', caption: 'Scheduled' },
    ],
    sections: [
      {
        title: 'Environmental Records',
        columns: ['Category', 'Metric', 'Value', 'Limit', 'Status'],
        empty: { icon: 'Leaf', title: 'No environmental records' },
      },
    ],
  },
  {
    id: '188',
    route: '/iso-quality-management',
    title: 'ISO Quality Management',
    subtitle: 'ISO certification tracking and quality management system',
    icon: 'Award',
    stats: [
      { label: 'Certifications', value: 0, caption: 'Active', highlight: true },
      { label: 'Audits Passed', value: 0, caption: 'This year', tone: 'info' },
      { label: 'NCRs Open', value: 0, caption: 'Non-conformances', tone: 'warning' },
      { label: 'Next Audit', value: '—', caption: 'Scheduled' },
    ],
    sections: [
      {
        title: 'Certifications',
        columns: ['Standard', 'Scope', 'Certified Until', 'Auditor', 'Status'],
        empty: { icon: 'Award', title: 'No ISO certifications recorded' },
      },
    ],
  },
  {
    id: '189',
    route: '/equipment-calibration',
    title: 'Equipment Calibration',
    subtitle: 'Calibration schedules and records for workshop equipment',
    icon: 'Ruler',
    action: { label: 'Schedule Calibration', icon: 'Plus' },
    stats: [
      { label: 'Equipment', value: 0, caption: 'Tracked', highlight: true },
      { label: 'Due', value: 0, caption: 'Calibration needed', tone: 'warning' },
      { label: 'Calibrated', value: 0, caption: 'This quarter', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past schedule' },
    ],
    sections: [
      {
        title: 'Calibration Schedule',
        searchable: true,
        columns: ['Equipment', 'Type', 'Last Calibrated', 'Next Due', 'Status'],
        empty: { icon: 'Ruler', title: 'No equipment tracked for calibration' },
      },
    ],
  },
  {
    id: '190',
    route: '/franchise-management',
    title: 'Franchise Management',
    subtitle: 'Franchise operations and performance monitoring',
    icon: 'Building2',
    stats: [
      { label: 'Franchises', value: 0, caption: 'Active', highlight: true },
      { label: 'Revenue', value: '0.00 SAR', caption: 'Network total', tone: 'info' },
      { label: 'Compliance', value: '0%', caption: 'Average score' },
      { label: 'New Applications', value: 0, caption: 'Pending', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Franchise Locations',
        searchable: true,
        columns: ['Franchise', 'Location', 'Revenue', 'Rating', 'Status'],
        empty: { icon: 'Building2', title: 'No franchises registered' },
      },
    ],
  },
  {
    id: '191',
    route: '/globalization-layer',
    title: 'Globalization Layer',
    subtitle: 'Multi-language, multi-currency and regional settings',
    icon: 'Globe',
    stats: [
      { label: 'Languages', value: 0, caption: 'Enabled', highlight: true },
      { label: 'Currencies', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Regions', value: 0, caption: 'Configured' },
      { label: 'Translation Coverage', value: '0%', caption: 'Complete' },
    ],
    sections: [
      {
        title: 'Localization Settings',
        columns: ['Setting', 'Type', 'Value', 'Status'],
        empty: { icon: 'Globe', title: 'No localization settings configured' },
      },
    ],
  },
  {
    id: '192',
    route: '/multi-location-dashboard',
    title: 'Multi Location Dashboard',
    subtitle: 'Performance overview across all branch locations',
    icon: 'MapPin',
    stats: [
      { label: 'Locations', value: 0, caption: 'Active branches', highlight: true },
      { label: 'Total Revenue', value: '0.00 SAR', caption: 'All locations', tone: 'info' },
      { label: 'Best Performer', value: '—', caption: 'By revenue' },
      { label: 'Needs Attention', value: 0, caption: 'Below target', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Location Performance',
        columns: ['Location', 'Revenue', 'Jobs', 'Satisfaction', 'Status'],
        empty: { icon: 'MapPin', title: 'No locations configured' },
      },
    ],
  },
]
