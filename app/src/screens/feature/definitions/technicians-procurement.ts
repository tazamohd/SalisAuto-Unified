import type { FeatureDef } from '../types'

/** Feature-map definitions — Technician management, parts marketplace, purchase
 *  agent, technician portal and technician app.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const TECHNICIANS_PROCUREMENT_DEFS: readonly FeatureDef[] = [
  {
    id: '099',
    route: '/technician-management',
    title: 'Technician Management',
    subtitle: 'Manage technician profiles, skills and assignments',
    icon: 'UserCog',
    action: { label: 'Add Technician', icon: 'Plus' },
    stats: [
      { label: 'Technicians', value: 0, caption: 'Active', highlight: true },
      { label: 'On Duty', value: 0, caption: 'Clocked in', tone: 'info' },
      { label: 'Certifications Expiring', value: 0, caption: 'Within 30 days', tone: 'warning' },
      { label: 'Avg Jobs/Day', value: 0, caption: 'Per technician' },
    ],
    sections: [
      {
        title: 'Technician Directory',
        searchable: true,
        columns: ['Name', 'Level', 'Specialisation', 'Rate', 'Certifications', 'Status'],
        empty: { icon: 'UserCog', title: 'No technicians registered' },
      },
    ],
  },
  {
    id: '100',
    route: '/technician-leaderboards',
    title: 'Technician Leaderboards',
    subtitle: 'Performance rankings and achievement tracking',
    icon: 'Trophy',
    stats: [
      { label: 'Top Performer', value: '—', caption: 'This month', highlight: true },
      { label: 'Jobs Completed', value: 0, caption: 'Team total', tone: 'info' },
      { label: 'First-Time Fix', value: '0%', caption: 'Team average' },
      { label: 'Avg Rating', value: '0.0', caption: 'Customer score' },
    ],
    sections: [
      {
        title: 'Rankings',
        columns: ['Rank', 'Technician', 'Jobs', 'Efficiency', 'Rating', 'Points'],
        empty: { icon: 'Trophy', title: 'Not enough data to rank yet' },
      },
    ],
  },
  {
    id: '101',
    route: '/technician-performance',
    title: 'Technician Performance',
    subtitle: 'Detailed performance metrics and productivity analysis',
    icon: 'TrendingUp',
    stats: [
      { label: 'Avg Efficiency', value: '0%', caption: 'Labour vs estimated', highlight: true },
      { label: 'Comebacks', value: 0, caption: 'Rework jobs', tone: 'warning' },
      { label: 'Revenue per Tech', value: 'SAR 0.00', caption: 'This month', tone: 'info' },
      { label: 'Utilisation', value: '0%', caption: 'Billable hours' },
    ],
    sections: [
      {
        title: 'Performance Summary',
        searchable: true,
        columns: ['Technician', 'Jobs', 'Efficiency', 'Comebacks', 'Revenue', 'Rating'],
        empty: { icon: 'TrendingUp', title: 'No performance data yet' },
      },
    ],
  },
  {
    id: '065',
    route: '/parts-marketplace',
    title: 'Parts Marketplace',
    subtitle: 'Browse and purchase parts from network suppliers',
    icon: 'Store',
    stats: [
      { label: 'Listed Parts', value: 0, caption: 'From suppliers', highlight: true },
      { label: 'Suppliers', value: 0, caption: 'Active vendors', tone: 'info' },
      { label: 'Orders Placed', value: 0, caption: 'This month' },
      { label: 'Avg Savings', value: '0%', caption: 'Vs list price' },
    ],
    sections: [
      {
        title: 'Marketplace Listings',
        searchable: true,
        columns: ['Part', 'Supplier', 'Price', 'Availability', 'Lead Time'],
        empty: { icon: 'Store', title: 'No marketplace listings available' },
      },
    ],
  },
  {
    id: '066',
    route: '/dynamic-pricing',
    title: 'Dynamic Pricing',
    subtitle: 'Demand-based pricing rules for services and parts',
    icon: 'DollarSign',
    action: { label: 'New Rule', icon: 'Plus' },
    stats: [
      { label: 'Active Rules', value: 0, caption: 'Pricing rules', highlight: true },
      { label: 'Adjustments Today', value: 0, caption: 'Prices changed', tone: 'info' },
      { label: 'Revenue Impact', value: 'SAR 0.00', caption: 'Additional revenue' },
      { label: 'Override Rate', value: '0%', caption: 'Manual overrides', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Pricing Rules',
        searchable: true,
        columns: ['Rule', 'Applies To', 'Adjustment', 'Trigger', 'Status'],
        empty: { icon: 'DollarSign', title: 'No dynamic pricing rules defined' },
      },
    ],
  },
  {
    id: '071',
    route: '/parts-network-dashboard',
    title: 'Parts Network Dashboard',
    subtitle: 'Overview of inter-garage parts sharing network',
    icon: 'Network',
    stats: [
      { label: 'Network Members', value: 0, caption: 'Connected garages', highlight: true },
      { label: 'Active Requests', value: 0, caption: 'Open now', tone: 'info' },
      { label: 'Fulfilled', value: 0, caption: 'This month' },
      { label: 'Avg Response', value: '0h', caption: 'Time to quote' },
    ],
    sections: [
      {
        title: 'Network Activity',
        columns: ['Type', 'From', 'To', 'Part', 'Status', 'Date'],
        empty: { icon: 'Network', title: 'No network activity yet' },
      },
    ],
  },
  {
    id: '058',
    route: '/smart-parts-recommendations',
    title: 'Smart Parts Recommendations',
    subtitle: 'AI-suggested parts based on vehicle and service patterns',
    icon: 'Lightbulb',
    stats: [
      { label: 'Recommendations', value: 0, caption: 'This month', highlight: true },
      { label: 'Accepted', value: 0, caption: 'Added to orders', tone: 'info' },
      { label: 'Dismissed', value: 0, caption: 'Skipped' },
      { label: 'Accuracy', value: '0%', caption: 'Acceptance rate' },
    ],
    sections: [
      {
        title: 'Current Recommendations',
        columns: ['Vehicle', 'Service', 'Suggested Part', 'Confidence', 'Action'],
        empty: { icon: 'Lightbulb', title: 'No recommendations available', description: 'Recommendations need service history to learn from.' },
      },
    ],
  },
  {
    id: '067',
    route: '/intelligent-price-optimizer',
    title: 'Intelligent Price Optimizer',
    subtitle: 'AI-driven pricing suggestions based on market and demand',
    icon: 'Brain',
    stats: [
      { label: 'Optimised Items', value: 0, caption: 'Parts & services', highlight: true },
      { label: 'Revenue Uplift', value: 'SAR 0.00', caption: 'Estimated gain', tone: 'info' },
      { label: 'Below Market', value: 0, caption: 'Underpriced items', tone: 'warning' },
      { label: 'Model Confidence', value: '0%', caption: 'Average' },
    ],
    sections: [
      {
        title: 'Price Suggestions',
        searchable: true,
        columns: ['Item', 'Current Price', 'Suggested', 'Change', 'Reason'],
        empty: { icon: 'Brain', title: 'Not enough data to optimise prices yet' },
      },
    ],
  },
  {
    id: '064',
    route: '/interactive-3-d-parts',
    title: 'Interactive 3D Parts',
    subtitle: 'Exploded 3D views for part identification and ordering',
    icon: 'Box',
    stats: [
      { label: '3D Models', value: 0, caption: 'Available', highlight: true },
      { label: 'Vehicle Makes', value: 0, caption: 'Covered', tone: 'info' },
      { label: 'Parts Identified', value: 0, caption: 'This month' },
      { label: 'Orders from 3D', value: 0, caption: 'Placed via viewer' },
    ],
    sections: [
      {
        title: 'Available Models',
        searchable: true,
        columns: ['Vehicle', 'System', 'Parts Count', 'Last Updated'],
        empty: { icon: 'Box', title: 'No 3D models available yet' },
      },
    ],
  },
  {
    id: '070',
    route: '/vendor-supplier-portal',
    title: 'Vendor Supplier Portal',
    subtitle: 'Self-service portal for suppliers to manage orders and invoices',
    icon: 'Building',
    stats: [
      { label: 'Active Vendors', value: 0, caption: 'With portal access', highlight: true },
      { label: 'Open Orders', value: 0, caption: 'Pending fulfilment', tone: 'info' },
      { label: 'Pending Invoices', value: 0, caption: 'Awaiting payment', tone: 'warning' },
      { label: 'Avg Fulfilment', value: '0d', caption: 'Order to delivery' },
    ],
    sections: [
      {
        title: 'Vendor Activity',
        searchable: true,
        columns: ['Vendor', 'Open Orders', 'Pending Invoices', 'Last Activity', 'Rating'],
        empty: { icon: 'Building', title: 'No vendors with portal access' },
      },
    ],
  },
  {
    id: '079',
    route: '/purchase-agent-dashboard',
    title: 'Purchase Agent Dashboard',
    subtitle: 'Manage procurement, track orders and monitor inventory levels',
    icon: 'ShoppingCart',
    stats: [
      { label: 'Pending Orders', value: 0, caption: 'Awaiting action', highlight: true },
      { label: 'Low Stock Items', value: 0, caption: 'Needs attention', tone: 'warning' },
      { label: 'Active Suppliers', value: 0, caption: 'In network', tone: 'info' },
      { label: 'Total Order Value', value: 'SAR 0.00', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Recent Purchase Orders',
        subtitle: 'Latest procurement activities',
        columns: ['PO Number', 'Supplier', 'Items', 'Total', 'Status'],
        empty: { icon: 'ShoppingCart', title: 'No purchase orders yet' },
      },
      {
        title: 'Low Stock Alerts',
        subtitle: 'Items requiring immediate attention',
        columns: ['Part', 'SKU', 'On Hand', 'Threshold', 'Suggested Action'],
        empty: { icon: 'CheckCircle', title: 'All inventory levels are healthy' },
      },
    ],
  },
  {
    id: '080',
    route: '/purchase-agent-tasks',
    title: 'Purchase Agent Tasks',
    subtitle: 'Task inbox for procurement activities and follow-ups',
    icon: 'ClipboardList',
    stats: [
      { label: 'Open Tasks', value: 0, caption: 'Assigned to you', highlight: true },
      { label: 'Due Today', value: 0, caption: 'Needs action', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'This week', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past deadline' },
    ],
    sections: [
      {
        title: 'Task Inbox',
        searchable: true,
        columns: ['Task', 'Priority', 'Related To', 'Due', 'Status'],
        empty: { icon: 'ClipboardList', title: 'No tasks assigned' },
      },
    ],
  },
  {
    id: '081',
    route: '/purchase-agent-quotations',
    title: 'Purchase Agent Quotations',
    subtitle: 'Request and compare supplier quotations',
    icon: 'FileSearch',
    action: { label: 'Request Quote', icon: 'Plus' },
    stats: [
      { label: 'Open RFQs', value: 0, caption: 'Awaiting quotes', highlight: true },
      { label: 'Quotes Received', value: 0, caption: 'To compare', tone: 'info' },
      { label: 'Expiring Soon', value: 0, caption: 'Within 7 days', tone: 'warning' },
      { label: 'Converted', value: 0, caption: 'To purchase orders' },
    ],
    sections: [
      {
        title: 'Quotations',
        searchable: true,
        columns: ['RFQ Number', 'Parts', 'Suppliers Quoted', 'Best Price', 'Deadline', 'Status'],
        empty: { icon: 'FileSearch', title: 'No quotation requests' },
      },
    ],
  },
  {
    id: '082',
    route: '/purchase-agent-payments',
    title: 'Purchase Agent Payments',
    subtitle: 'Track supplier payments and outstanding balances',
    icon: 'Banknote',
    stats: [
      { label: 'Due This Month', value: 'SAR 0.00', caption: 'Payable', highlight: true },
      { label: 'Overdue', value: 'SAR 0.00', caption: 'Past terms', tone: 'warning' },
      { label: 'Paid This Month', value: 'SAR 0.00', caption: 'Settled', tone: 'info' },
      { label: 'Credit Available', value: 'SAR 0.00', caption: 'Supplier credit' },
    ],
    sections: [
      {
        title: 'Payment Schedule',
        searchable: true,
        columns: ['Supplier', 'Invoice', 'Amount', 'Due Date', 'Status'],
        empty: { icon: 'Banknote', title: 'No payments scheduled' },
      },
    ],
  },
  {
    id: '083',
    route: '/purchase-agent-delivery',
    title: 'Purchase Agent Delivery',
    subtitle: 'Track inbound deliveries and receive stock',
    icon: 'PackageCheck',
    stats: [
      { label: 'Expected Today', value: 0, caption: 'Deliveries', highlight: true },
      { label: 'In Transit', value: 0, caption: 'On the way', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past expected date', tone: 'warning' },
      { label: 'Received Today', value: 0, caption: 'Checked in' },
    ],
    sections: [
      {
        title: 'Inbound Deliveries',
        columns: ['PO Number', 'Supplier', 'Items', 'Expected', 'Tracking', 'Status'],
        empty: { icon: 'PackageCheck', title: 'No deliveries expected' },
      },
    ],
  },
  {
    id: '084',
    route: '/purchase-agent-orders',
    title: 'Purchase Agent Orders',
    subtitle: 'All purchase orders with full lifecycle tracking',
    icon: 'ShoppingBag',
    action: { label: 'New Order', icon: 'Plus' },
    stats: [
      { label: 'Total Orders', value: 0, caption: 'All time', highlight: true },
      { label: 'Open', value: 0, caption: 'In progress', tone: 'info' },
      { label: 'Pending Approval', value: 0, caption: 'Awaiting sign-off', tone: 'warning' },
      { label: 'This Month', value: 'SAR 0.00', caption: 'Order value' },
    ],
    sections: [
      {
        title: 'Purchase Orders',
        searchable: true,
        columns: ['PO Number', 'Supplier', 'Items', 'Total', 'Created', 'Status'],
        empty: { icon: 'ShoppingBag', title: 'No purchase orders' },
      },
    ],
  },
  {
    id: '085',
    route: '/purchase-agent-suppliers',
    title: 'Purchase Agent Suppliers',
    subtitle: 'Manage supplier relationships and evaluate performance',
    icon: 'Building2',
    action: { label: 'Add Supplier', icon: 'Plus' },
    stats: [
      { label: 'Active Suppliers', value: 0, caption: 'In network', highlight: true },
      { label: 'Preferred', value: 0, caption: 'Top-rated', tone: 'info' },
      { label: 'New This Month', value: 0, caption: 'Recently added' },
      { label: 'Avg Rating', value: '0.0', caption: 'Out of 5' },
    ],
    sections: [
      {
        title: 'Supplier Directory',
        searchable: true,
        columns: ['Supplier', 'Category', 'Lead Time', 'Rating', 'Orders', 'Status'],
        empty: { icon: 'Building2', title: 'No suppliers added' },
      },
    ],
  },
  {
    id: '086',
    route: '/purchase-agent-inventory',
    title: 'Purchase Agent Inventory',
    subtitle: 'Monitor stock levels and identify procurement needs',
    icon: 'PackageSearch',
    stats: [
      { label: 'Tracked SKUs', value: 0, caption: 'Parts monitored', highlight: true },
      { label: 'Low Stock', value: 0, caption: 'Below threshold', tone: 'warning' },
      { label: 'On Order', value: 0, caption: 'Inbound', tone: 'info' },
      { label: 'Stock Value', value: 'SAR 0.00', caption: 'Total on hand' },
    ],
    sections: [
      {
        title: 'Inventory Status',
        searchable: true,
        columns: ['Part', 'SKU', 'On Hand', 'On Order', 'Threshold', 'Status'],
        empty: { icon: 'PackageSearch', title: 'No inventory items tracked' },
      },
    ],
  },
  {
    id: '087',
    route: '/purchase-agent-price-compare',
    title: 'Purchase Agent Price Compare',
    subtitle: 'Compare pricing across suppliers for the same part',
    icon: 'ArrowLeftRight',
    stats: [
      { label: 'Comparisons', value: 0, caption: 'Parts compared', highlight: true },
      { label: 'Potential Savings', value: 'SAR 0.00', caption: 'If switched', tone: 'info' },
      { label: 'Price Drops', value: 0, caption: 'Since last check' },
      { label: 'Suppliers Covered', value: 0, caption: 'With pricing data' },
    ],
    sections: [
      {
        title: 'Price Comparisons',
        searchable: true,
        columns: ['Part', 'Current Supplier', 'Current Price', 'Best Price', 'Best Supplier', 'Savings'],
        empty: { icon: 'ArrowLeftRight', title: 'No price comparisons yet' },
      },
    ],
  },
  {
    id: '088',
    route: '/purchase-agent-tracking',
    title: 'Purchase Agent Tracking',
    subtitle: 'Track shipments and deliveries in real time',
    icon: 'MapPin',
    stats: [
      { label: 'Active Shipments', value: 0, caption: 'In transit', highlight: true },
      { label: 'Arriving Today', value: 0, caption: 'Expected delivery', tone: 'info' },
      { label: 'Delayed', value: 0, caption: 'Behind schedule', tone: 'warning' },
      { label: 'Delivered', value: 0, caption: 'This week' },
    ],
    sections: [
      {
        title: 'Shipment Tracking',
        searchable: true,
        columns: ['Tracking ID', 'PO Number', 'Supplier', 'Origin', 'ETA', 'Status'],
        empty: { icon: 'MapPin', title: 'No shipments to track' },
      },
    ],
  },
  {
    id: '089',
    route: '/purchase-agent-reports',
    title: 'Purchase Agent Reports',
    subtitle: 'Procurement analytics and spending reports',
    icon: 'BarChart3',
    stats: [
      { label: 'Total Spend', value: 'SAR 0.00', caption: 'This month', highlight: true },
      { label: 'Orders', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Avg Order Value', value: 'SAR 0.00', caption: 'Per order' },
      { label: 'Savings Achieved', value: 'SAR 0.00', caption: 'Vs list price' },
    ],
    sections: [
      {
        title: 'Spending by Category',
        columns: ['Category', 'Orders', 'Spend', 'Budget', 'Variance'],
        empty: { icon: 'BarChart3', title: 'No procurement data to report' },
      },
      {
        title: 'Top Suppliers by Spend',
        columns: ['Supplier', 'Orders', 'Total Spend', 'Avg Lead Time', 'Rating'],
        empty: { icon: 'Building2', title: 'No supplier data yet' },
      },
    ],
  },
  {
    id: '090',
    route: '/technician-portal-dashboard',
    title: 'Technician Portal Dashboard',
    subtitle: 'Personal work overview and daily schedule',
    icon: 'LayoutDashboard',
    stats: [
      { label: "Today's Jobs", value: 0, caption: 'Scheduled', highlight: true },
      { label: 'Active Jobs', value: 0, caption: 'In progress', tone: 'info' },
      { label: 'Completed Today', value: 0, caption: 'Finished' },
      { label: 'Total Assigned', value: 0, caption: 'All open jobs' },
    ],
    sections: [
      {
        title: "Today's Schedule",
        subtitle: 'Jobs scheduled for today',
        columns: ['Time', 'Vehicle', 'Service', 'Bay', 'Status'],
        empty: { icon: 'Clock', title: 'No jobs scheduled for today' },
      },
      {
        title: 'Active Jobs',
        subtitle: 'Jobs currently in progress or assigned to you',
        columns: ['Job Card', 'Vehicle', 'Service', 'Started', 'Status'],
        empty: { icon: 'AlertCircle', title: 'No active jobs' },
      },
    ],
  },
  {
    id: '091',
    route: '/technician-portal-my-jobs',
    title: 'Technician Portal My Jobs',
    subtitle: 'All jobs assigned to you across all statuses',
    icon: 'Wrench',
    stats: [
      { label: 'Assigned', value: 0, caption: 'Total jobs', highlight: true },
      { label: 'In Progress', value: 0, caption: 'Working on', tone: 'info' },
      { label: 'Paused', value: 0, caption: 'Waiting for parts', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'This week' },
    ],
    sections: [
      {
        title: 'My Jobs',
        searchable: true,
        columns: ['Job Card', 'Vehicle', 'Service', 'Priority', 'Due', 'Status'],
        empty: { icon: 'Wrench', title: 'No jobs assigned to you' },
      },
    ],
  },
  {
    id: '092',
    route: '/technician-portal-time-clock',
    title: 'Technician Portal Time Clock',
    subtitle: 'Clock in/out and track labour hours per job',
    icon: 'Clock',
    action: { label: 'Clock In', icon: 'Play' },
    stats: [
      { label: 'Hours Today', value: '0.0', caption: 'Logged', highlight: true },
      { label: 'This Week', value: '0.0', caption: 'Total hours', tone: 'info' },
      { label: 'Billable', value: '0%', caption: 'Of logged hours' },
      { label: 'Overtime', value: '0.0', caption: 'Extra hours', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Time Entries',
        columns: ['Date', 'Job Card', 'Start', 'End', 'Duration', 'Type'],
        empty: { icon: 'Clock', title: 'No time entries recorded' },
      },
    ],
  },
  {
    id: '093',
    route: '/technician-portal-parts',
    title: 'Technician Portal Parts',
    subtitle: 'Request and lookup parts for your jobs',
    icon: 'Package',
    action: { label: 'Request Part', icon: 'Plus' },
    stats: [
      { label: 'My Requests', value: 0, caption: 'Open', highlight: true },
      { label: 'Ready for Pickup', value: 0, caption: 'At store', tone: 'info' },
      { label: 'Backordered', value: 0, caption: 'Waiting on supplier', tone: 'warning' },
      { label: 'Used This Week', value: 0, caption: 'Parts consumed' },
    ],
    sections: [
      {
        title: 'Parts Requests',
        searchable: true,
        columns: ['Part', 'Job Card', 'Quantity', 'Requested', 'Status'],
        empty: { icon: 'Package', title: 'No parts requested' },
      },
    ],
  },
  {
    id: '094',
    route: '/technician-portal-documentation',
    title: 'Technician Portal Documentation',
    subtitle: 'Service manuals, technical bulletins and repair guides',
    icon: 'BookOpen',
    stats: [
      { label: 'Documents', value: 0, caption: 'Available', highlight: true },
      { label: 'Manuals', value: 0, caption: 'Service manuals', tone: 'info' },
      { label: 'Bulletins', value: 0, caption: 'Technical updates', tone: 'info' },
      { label: 'Recently Added', value: 0, caption: 'This month' },
    ],
    sections: [
      {
        title: 'Documentation Library',
        searchable: true,
        columns: ['Title', 'Type', 'Make/Model', 'Updated', 'Downloads'],
        empty: { icon: 'BookOpen', title: 'No documentation available' },
      },
    ],
  },
  {
    id: '095',
    route: '/technician-portal-profile',
    title: 'Technician Portal Profile',
    subtitle: 'Your profile, certifications and skill matrix',
    icon: 'User',
    stats: [
      { label: 'Certifications', value: 0, caption: 'Active', highlight: true },
      { label: 'Skills', value: 0, caption: 'Listed', tone: 'info' },
      { label: 'Expiring', value: 0, caption: 'Needs renewal', tone: 'warning' },
      { label: 'Experience', value: '0y', caption: 'On platform' },
    ],
    sections: [
      {
        title: 'Certifications',
        columns: ['Certification', 'Issuer', 'Obtained', 'Expires', 'Status'],
        empty: { icon: 'Award', title: 'No certifications recorded' },
      },
    ],
  },
  {
    id: '096',
    route: '/technician-portal-attendance',
    title: 'Technician Portal Attendance',
    subtitle: 'Attendance history and leave records',
    icon: 'CalendarCheck',
    stats: [
      { label: 'Present Days', value: 0, caption: 'This month', highlight: true },
      { label: 'Late Arrivals', value: 0, caption: 'This month', tone: 'warning' },
      { label: 'Leave Used', value: 0, caption: 'Days', tone: 'info' },
      { label: 'Leave Balance', value: 0, caption: 'Days remaining' },
    ],
    sections: [
      {
        title: 'Attendance Log',
        columns: ['Date', 'Clock In', 'Clock Out', 'Hours', 'Status'],
        empty: { icon: 'CalendarCheck', title: 'No attendance records' },
      },
    ],
  },
  {
    id: '097',
    route: '/technician-portal-guides',
    title: 'Technician Portal Guides',
    subtitle: 'Step-by-step repair and maintenance guides',
    icon: 'FileText',
    stats: [
      { label: 'Guides', value: 0, caption: 'Available', highlight: true },
      { label: 'By Make', value: 0, caption: 'Vehicle makes covered', tone: 'info' },
      { label: 'Recently Updated', value: 0, caption: 'This month' },
      { label: 'Your Bookmarks', value: 0, caption: 'Saved guides' },
    ],
    sections: [
      {
        title: 'Repair Guides',
        searchable: true,
        columns: ['Guide', 'Make/Model', 'Category', 'Difficulty', 'Updated'],
        empty: { icon: 'FileText', title: 'No guides available' },
      },
    ],
  },
  {
    id: '098',
    route: '/technician-portal-software',
    title: 'Technician Portal Software',
    subtitle: 'Diagnostic software tools and OEM applications',
    icon: 'Monitor',
    stats: [
      { label: 'Tools Available', value: 0, caption: 'Software licenses', highlight: true },
      { label: 'Active Sessions', value: 0, caption: 'In use now', tone: 'info' },
      { label: 'Updates Available', value: 0, caption: 'Needs update', tone: 'warning' },
      { label: 'Expiring Licences', value: 0, caption: 'Within 30 days' },
    ],
    sections: [
      {
        title: 'Software Tools',
        columns: ['Tool', 'Manufacturer', 'Version', 'Licence Expires', 'Status'],
        empty: { icon: 'Monitor', title: 'No software tools configured' },
      },
    ],
  },
  {
    id: '102',
    route: '/technician-mobile',
    title: 'Technician Mobile',
    subtitle: 'Mobile-optimised view for workshop floor technicians',
    icon: 'Smartphone',
    stats: [
      { label: "Today's Jobs", value: 0, caption: 'Assigned', highlight: true },
      { label: 'In Progress', value: 0, caption: 'Working on', tone: 'info' },
      { label: 'Completed', value: 0, caption: 'Today' },
      { label: 'Pending Parts', value: 0, caption: 'Waiting', tone: 'warning' },
    ],
    sections: [
      {
        title: 'My Jobs',
        columns: ['Vehicle', 'Service', 'Bay', 'Priority', 'Status'],
        empty: { icon: 'Wrench', title: 'No jobs assigned' },
      },
    ],
  },
  {
    id: '103',
    route: '/technician-app-home',
    title: 'Technician App Home',
    subtitle: 'Quick access dashboard for technician mobile app',
    icon: 'Home',
    stats: [
      { label: 'Active Jobs', value: 0, caption: 'Right now', highlight: true },
      { label: 'Hours Logged', value: '0.0', caption: 'Today', tone: 'info' },
      { label: 'Parts Pending', value: 0, caption: 'For your jobs', tone: 'warning' },
      { label: 'Messages', value: 0, caption: 'Unread' },
    ],
    sections: [
      {
        title: 'Quick Access',
        columns: ['Action', 'Details', 'Status'],
        empty: { icon: 'Home', title: 'No pending actions' },
      },
    ],
  },
  {
    id: '104',
    route: '/technician-app-jobs',
    title: 'Technician App Jobs',
    subtitle: 'Job list with quick status updates from mobile',
    icon: 'Clipboard',
    stats: [
      { label: 'My Jobs', value: 0, caption: 'Total assigned', highlight: true },
      { label: 'Due Today', value: 0, caption: 'Complete by end of day', tone: 'warning' },
      { label: 'On Hold', value: 0, caption: 'Blocked', tone: 'warning' },
      { label: 'Avg Time', value: '0h', caption: 'Per job' },
    ],
    sections: [
      {
        title: 'Job List',
        searchable: true,
        columns: ['Vehicle', 'Service', 'Priority', 'Due', 'Status'],
        empty: { icon: 'Clipboard', title: 'No jobs in your queue' },
      },
    ],
  },
  {
    id: '105',
    route: '/technician-app-clock',
    title: 'Technician App Clock',
    subtitle: 'Simple clock in/out and labour time tracking',
    icon: 'Timer',
    action: { label: 'Clock In', icon: 'Play' },
    stats: [
      { label: 'Status', value: 'Off', caption: 'Not clocked in', highlight: true },
      { label: 'Today', value: '0.0h', caption: 'Hours worked', tone: 'info' },
      { label: 'This Week', value: '0.0h', caption: 'Total hours' },
      { label: 'Break Time', value: '0m', caption: 'Taken today' },
    ],
    sections: [
      {
        title: "Today's Log",
        columns: ['Event', 'Time', 'Job Card', 'Duration'],
        empty: { icon: 'Timer', title: 'No clock events today' },
      },
    ],
  },
  {
    id: '106',
    route: '/technician-app-lookup',
    title: 'Technician App Lookup',
    subtitle: 'Quick part and vehicle information lookup',
    icon: 'Search',
    stats: [
      { label: 'Lookups Today', value: 0, caption: 'Searches', highlight: true },
      { label: 'Parts Found', value: 0, caption: 'In stock', tone: 'info' },
      { label: 'Not Found', value: 0, caption: 'Unavailable', tone: 'warning' },
      { label: 'Ordered from Lookup', value: 0, caption: 'Triggered orders' },
    ],
    sections: [
      {
        title: 'Recent Lookups',
        columns: ['Query', 'Type', 'Result', 'When'],
        empty: { icon: 'Search', title: 'No recent lookups' },
      },
    ],
  },
  {
    id: '107',
    route: '/technician-app-profile',
    title: 'Technician App Profile',
    subtitle: 'Personal profile and preferences from mobile',
    icon: 'User',
    stats: [
      { label: 'Jobs Completed', value: 0, caption: 'All time', highlight: true },
      { label: 'Rating', value: '0.0', caption: 'Average', tone: 'info' },
      { label: 'Certifications', value: 0, caption: 'Active' },
      { label: 'Efficiency', value: '0%', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Recent Activity',
        columns: ['Job Card', 'Vehicle', 'Service', 'Hours', 'Date'],
        empty: { icon: 'User', title: 'No activity to show' },
      },
    ],
  },
]
