import type { FeatureDef } from '../types'

/** Feature-map definitions — Diagnostics hub, dashboards, customers, vehicles,
 *  fleet, parts, inventory and suppliers.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const OPERATIONS_DEFS: readonly FeatureDef[] = [
  // ── Diagnostics hub ───────────────────────────────────────────────────────
  {
    id: '037',
    route: '/diagnostics-obd-hub',
    title: 'Diagnostics & OBD Hub',
    subtitle: 'Connected diagnostic tools and live fault codes',
    icon: 'Cpu',
    stats: [
      { label: 'Devices Online', value: 0, caption: 'Connected', highlight: true },
      { label: 'Active Sessions', value: 0, caption: 'Reading now', tone: 'info' },
      { label: 'Open Fault Codes', value: 0, caption: 'Unresolved', tone: 'warning' },
      { label: 'Scans Today', value: 0, caption: 'Completed' },
    ],
    sections: [
      {
        title: 'Connected Devices',
        columns: ['Device', 'Bay', 'Vehicle', 'Status', 'Fault Codes'],
        empty: { icon: 'Cpu', title: 'No diagnostic devices connected' },
      },
    ],
  },
  {
    id: '040',
    route: '/oem-software-subscriptions',
    title: 'OEM Software Subscriptions',
    subtitle: 'Manufacturer diagnostic licences and renewal dates',
    icon: 'KeyRound',
    stats: [
      { label: 'Subscriptions', value: 0, caption: 'Active licences', highlight: true },
      { label: 'Expiring Soon', value: 0, caption: 'Within 30 days', tone: 'warning' },
      { label: 'Seats In Use', value: 0, caption: 'Of allocated', tone: 'info' },
      { label: 'Annual Cost', value: 'SAR 0.00', caption: 'Committed' },
    ],
    sections: [
      {
        title: 'Licences',
        columns: ['Manufacturer', 'Product', 'Seats', 'Renews', 'Status'],
        empty: { icon: 'KeyRound', title: 'No OEM subscriptions recorded' },
      },
    ],
  },
  {
    id: '001',
    route: '/dashboard-home',
    title: 'Dashboard Home',
    subtitle: 'Overview of garage operations and key metrics',
    icon: 'LayoutDashboard',
    stats: [
      { label: 'Active Jobs', value: 0, caption: 'In progress', highlight: true },
      { label: 'Pending Approvals', value: 0, caption: 'Awaiting action', tone: 'warning' },
      { label: "Today's Revenue", value: 'SAR 0.00', caption: 'Invoiced', tone: 'info' },
      { label: 'Customer Satisfaction', value: '0%', caption: 'This month' },
    ],
    sections: [
      {
        title: "Today's Schedule",
        columns: ['Time', 'Customer', 'Vehicle', 'Service', 'Status'],
        empty: { icon: 'Calendar', title: 'No appointments today' },
      },
      {
        title: 'Recent Activity',
        columns: ['Action', 'User', 'Details', 'When'],
        empty: { icon: 'Activity', title: 'No recent activity' },
      },
    ],
  },
  {
    id: '003',
    route: '/dashboard-main',
    title: 'Dashboard Main',
    subtitle: 'Comprehensive operational overview with real-time data',
    icon: 'BarChart3',
    stats: [
      { label: 'Total Jobs', value: 0, caption: 'This month', highlight: true },
      { label: 'Completed', value: 0, caption: 'Closed jobs', tone: 'info' },
      { label: 'Revenue', value: 'SAR 0.00', caption: 'This month' },
      { label: 'Utilisation', value: '0%', caption: 'Bay occupancy' },
    ],
    sections: [
      {
        title: 'Jobs by Status',
        columns: ['Status', 'Count', 'Avg Age', 'Revenue'],
        empty: { icon: 'BarChart3', title: 'No job data yet' },
      },
    ],
  },
  {
    id: '014',
    route: '/calendar',
    title: 'Calendar',
    subtitle: 'Unified calendar view of appointments, jobs and events',
    icon: 'Calendar',
    action: { label: 'New Event', icon: 'Plus' },
    stats: [
      { label: "Today's Events", value: 0, caption: 'Scheduled', highlight: true },
      { label: 'This Week', value: 0, caption: 'Upcoming', tone: 'info' },
      { label: 'Conflicts', value: 0, caption: 'Overlapping', tone: 'warning' },
      { label: 'Unconfirmed', value: 0, caption: 'Awaiting response' },
    ],
    sections: [
      {
        title: 'Upcoming Events',
        columns: ['Date', 'Time', 'Type', 'Customer', 'Details'],
        empty: { icon: 'Calendar', title: 'No events scheduled' },
      },
    ],
  },
  {
    id: '002',
    route: '/welcome-page',
    title: 'Welcome Page',
    subtitle: 'Personalised landing page after login',
    icon: 'Home',
    stats: [
      { label: 'Pending Tasks', value: 0, caption: 'Assigned to you', highlight: true },
      { label: 'Notifications', value: 0, caption: 'Unread', tone: 'info' },
      { label: 'Approvals', value: 0, caption: 'Waiting on you', tone: 'warning' },
      { label: 'Messages', value: 0, caption: 'New' },
    ],
    sections: [
      {
        title: 'My Tasks',
        columns: ['Task', 'Priority', 'Due', 'Status'],
        empty: { icon: 'CheckCircle', title: 'All caught up', description: 'No pending tasks assigned to you.' },
      },
    ],
  },
  {
    id: '004',
    route: '/customers-list',
    title: 'Customers List',
    subtitle: 'Management of customer profiles and contact information',
    icon: 'Users',
    action: { label: 'Add Customer', icon: 'Plus' },
    stats: [
      { label: 'Total Customers', value: 0, caption: 'Registered', highlight: true },
      { label: 'Active', value: 0, caption: 'Visited this quarter', tone: 'info' },
      { label: 'New This Month', value: 0, caption: 'Recently added' },
      { label: 'Inactive', value: 0, caption: 'No visit in 6 months', tone: 'warning' },
    ],
    sections: [
      {
        title: 'All Customers',
        searchable: true,
        columns: ['Name', 'Phone', 'Email', 'Vehicles', 'Last Visit'],
        empty: { icon: 'Users', title: 'No customers registered yet' },
      },
    ],
  },
  {
    id: '010',
    route: '/loyalty-program',
    title: 'Loyalty Program',
    subtitle: 'Manage tiered rewards, points and exclusive offers',
    icon: 'Gift',
    tabs: [
      { id: 'overview', label: 'Overview' },
      { id: 'members', label: 'Members', icon: 'Users' },
      { id: 'rewards', label: 'Rewards & Offers', icon: 'Gift' },
      { id: 'settings', label: 'Settings', icon: 'Settings' },
    ],
    stats: [
      { label: 'Total Members', value: 0, caption: 'Enrolled', highlight: true },
      { label: 'Active Offers', value: 0, caption: 'Rewards available', tone: 'info' },
      { label: 'Redemptions', value: 0, caption: 'This month' },
      { label: 'Avg Points', value: 0, caption: 'Per member' },
    ],
    sections: [
      {
        title: 'Member Activity',
        searchable: true,
        columns: ['Customer', 'Tier', 'Points', 'Joined', 'Last Activity'],
        empty: { icon: 'Gift', title: 'No loyalty members yet', description: 'Enrol your first customer to get started.' },
      },
    ],
  },
  {
    id: '021',
    route: '/vehicle-inspections',
    title: 'Vehicle Inspections',
    subtitle: 'Multi-point inspection records and results',
    icon: 'ClipboardCheck',
    action: { label: 'New Inspection', icon: 'Plus' },
    stats: [
      { label: 'Inspections Today', value: 0, caption: 'Completed', highlight: true },
      { label: 'Pass Rate', value: '0%', caption: 'This month', tone: 'info' },
      { label: 'Failed Items', value: 0, caption: 'Needs repair', tone: 'warning' },
      { label: 'Pending', value: 0, caption: 'In progress' },
    ],
    sections: [
      {
        title: 'Inspection Records',
        searchable: true,
        columns: ['Vehicle', 'Plate', 'Type', 'Inspector', 'Result', 'Date'],
        empty: { icon: 'ClipboardCheck', title: 'No inspections recorded yet' },
      },
    ],
  },
  {
    id: '020',
    route: '/vehicles-list',
    title: 'Vehicles List',
    subtitle: 'Browse and manage all registered vehicles',
    icon: 'Car',
    action: { label: 'Add Vehicle', icon: 'Plus' },
    stats: [
      { label: 'Total Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'In Service', value: 0, caption: 'Currently in workshop', tone: 'info' },
      { label: 'Due Service', value: 0, caption: 'Overdue maintenance', tone: 'warning' },
      { label: 'New This Month', value: 0, caption: 'Recently added' },
    ],
    sections: [
      {
        title: 'All Vehicles',
        searchable: true,
        columns: ['Vehicle', 'Plate', 'Owner', 'Year', 'Last Service'],
        empty: { icon: 'Car', title: 'No vehicles registered yet' },
      },
    ],
  },
  {
    id: '023',
    route: '/vehicle-history',
    title: 'Vehicle History',
    subtitle: 'Complete service and repair history per vehicle',
    icon: 'History',
    stats: [
      { label: 'Vehicles with History', value: 0, caption: 'Service records', highlight: true },
      { label: 'Total Services', value: 0, caption: 'All time', tone: 'info' },
      { label: 'Avg Services', value: 0, caption: 'Per vehicle' },
      { label: 'Warranty Claims', value: 0, caption: 'Linked to history' },
    ],
    sections: [
      {
        title: 'Service History',
        searchable: true,
        columns: ['Vehicle', 'Plate', 'Service', 'Date', 'Cost', 'Technician'],
        empty: { icon: 'History', title: 'No service history available' },
      },
    ],
  },
  {
    id: '015',
    route: '/workshop-calendar',
    title: 'Workshop Calendar',
    subtitle: 'Bay and technician scheduling for the workshop floor',
    icon: 'CalendarDays',
    action: { label: 'New Booking', icon: 'Plus' },
    stats: [
      { label: "Today's Jobs", value: 0, caption: 'Scheduled', highlight: true },
      { label: 'Bays Occupied', value: 0, caption: 'Currently', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past estimated time', tone: 'warning' },
      { label: 'Available Slots', value: 0, caption: 'This week' },
    ],
    sections: [
      {
        title: "Today's Schedule",
        columns: ['Time', 'Bay', 'Vehicle', 'Service', 'Technician', 'Status'],
        empty: { icon: 'CalendarDays', title: 'No jobs scheduled today' },
      },
    ],
  },
  {
    id: '029',
    route: '/fleet-tracking',
    title: 'Fleet Tracking',
    subtitle: 'Live GPS tracking for fleet and service vehicles',
    icon: 'Navigation',
    stats: [
      { label: 'Tracked Vehicles', value: 0, caption: 'With GPS', highlight: true },
      { label: 'On the Road', value: 0, caption: 'Moving now', tone: 'info' },
      { label: 'Idle', value: 0, caption: 'Stationary' },
      { label: 'Alerts', value: 0, caption: 'Speed or geofence', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Fleet Positions',
        searchable: true,
        columns: ['Vehicle', 'Driver', 'Location', 'Speed', 'Last Updated'],
        empty: { icon: 'Navigation', title: 'No fleet vehicles tracked' },
      },
    ],
  },
  {
    id: '032',
    route: '/towing-assistance',
    title: 'Towing Assistance',
    subtitle: 'Roadside recovery requests and dispatch',
    icon: 'Truck',
    action: { label: 'New Request', icon: 'Plus' },
    stats: [
      { label: 'Active Requests', value: 0, caption: 'In progress', highlight: true },
      { label: 'Dispatched', value: 0, caption: 'En route', tone: 'info' },
      { label: 'Completed Today', value: 0, caption: 'Delivered' },
      { label: 'Avg Response', value: '0m', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Tow Requests',
        columns: ['Reference', 'Customer', 'Pickup Location', 'Operator', 'ETA', 'Status'],
        empty: { icon: 'Truck', title: 'No towing requests' },
      },
    ],
  },
  {
    id: '060',
    route: '/automated-reordering',
    title: 'Automated Reordering',
    subtitle: 'Rules and triggers for automatic stock replenishment',
    icon: 'RefreshCcw',
    action: { label: 'New Rule', icon: 'Plus' },
    stats: [
      { label: 'Active Rules', value: 0, caption: 'Enabled', highlight: true },
      { label: 'Orders Created', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Below Threshold', value: 0, caption: 'Parts triggering soon', tone: 'warning' },
      { label: 'Savings', value: 'SAR 0.00', caption: 'Vs manual ordering' },
    ],
    sections: [
      {
        title: 'Reorder Rules',
        searchable: true,
        columns: ['Part', 'Current Stock', 'Threshold', 'Order Qty', 'Supplier', 'Status'],
        empty: { icon: 'RefreshCcw', title: 'No auto-reorder rules set up' },
      },
    ],
  },
  {
    id: '062',
    route: '/barcode-scanner',
    title: 'Barcode Scanner',
    subtitle: 'Scan parts and inventory items for quick lookup',
    icon: 'ScanBarcode',
    action: { label: 'Start Scan', icon: 'ScanLine' },
    stats: [
      { label: 'Scans Today', value: 0, caption: 'Items scanned', highlight: true },
      { label: 'Matched', value: 0, caption: 'Found in inventory', tone: 'info' },
      { label: 'Not Found', value: 0, caption: 'Unknown barcodes', tone: 'warning' },
      { label: 'Added to Job', value: 0, caption: 'Linked to job cards' },
    ],
    sections: [
      {
        title: 'Recent Scans',
        columns: ['Barcode', 'Part', 'SKU', 'Location', 'Scanned'],
        empty: { icon: 'ScanBarcode', title: 'No scans recorded yet' },
      },
    ],
  },
  {
    id: '069',
    route: '/purchase-orders',
    title: 'Purchase Orders',
    subtitle: 'Create and manage purchase orders for parts and supplies',
    icon: 'FileText',
    action: { label: 'New Order', icon: 'Plus' },
    stats: [
      { label: 'Open Orders', value: 0, caption: 'In progress', highlight: true },
      { label: 'Pending Approval', value: 0, caption: 'Awaiting sign-off', tone: 'warning' },
      { label: 'This Month', value: 'SAR 0.00', caption: 'Order value', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past delivery date' },
    ],
    sections: [
      {
        title: 'Purchase Orders',
        searchable: true,
        columns: ['PO Number', 'Supplier', 'Items', 'Total', 'Expected', 'Status'],
        empty: { icon: 'FileText', title: 'No purchase orders yet' },
      },
    ],
  },
  {
    id: '073',
    route: '/parts-network-my-requests',
    title: 'Parts Network My Requests',
    subtitle: 'Parts requests you have sent to the network',
    icon: 'Send',
    stats: [
      { label: 'Sent Requests', value: 0, caption: 'Total', highlight: true },
      { label: 'Awaiting Quotes', value: 0, caption: 'Pending response', tone: 'info' },
      { label: 'Quoted', value: 0, caption: 'Offers received' },
      { label: 'Expired', value: 0, caption: 'No response', tone: 'warning' },
    ],
    sections: [
      {
        title: 'My Requests',
        searchable: true,
        columns: ['Part', 'Quantity', 'Sent', 'Responses', 'Best Price', 'Status'],
        empty: { icon: 'Send', title: 'No requests sent yet' },
      },
    ],
  },
  {
    id: '074',
    route: '/parts-network-incoming-requests',
    title: 'Parts Network Incoming Requests',
    subtitle: 'Parts requests received from other garages',
    icon: 'Inbox',
    stats: [
      { label: 'Incoming', value: 0, caption: 'Total received', highlight: true },
      { label: 'Needs Response', value: 0, caption: 'Unanswered', tone: 'warning' },
      { label: 'Quoted', value: 0, caption: 'Responded', tone: 'info' },
      { label: 'Won', value: 0, caption: 'Orders placed' },
    ],
    sections: [
      {
        title: 'Incoming Requests',
        searchable: true,
        columns: ['From', 'Part', 'Quantity', 'Urgency', 'Received', 'Status'],
        empty: { icon: 'Inbox', title: 'No incoming requests' },
      },
    ],
  },
  {
    id: '054',
    route: '/inventory-management',
    title: 'Inventory Management',
    subtitle: 'Advanced inventory control with stock alerts and multi-location transfers',
    icon: 'Package',
    action: { label: 'Add Part', icon: 'Plus' },
    tabs: [
      { id: 'overview', label: 'Overview' },
      { id: 'alerts', label: 'Alerts', icon: 'Bell' },
      { id: 'auto-reorder', label: 'Auto-Reorder', icon: 'RefreshCw' },
      { id: 'transfers', label: 'Transfers', icon: 'ArrowLeftRight' },
    ],
    stats: [
      { label: 'Total Parts', value: 0, caption: 'Active items', highlight: true },
      { label: 'Low Stock Alerts', value: 0, caption: 'Requires attention', tone: 'warning' },
      { label: 'Pending Transfers', value: 0, caption: 'Awaiting approval', tone: 'info' },
      { label: 'Auto-Reorder Enabled', value: 0, caption: 'Active rules' },
    ],
    sections: [
      {
        title: 'Inventory Summary',
        subtitle: 'Quick overview of parts inventory',
        searchable: true,
        columns: ['Part Name', 'SKU', 'Category', 'Stock Status'],
        empty: { icon: 'Package', title: 'No parts in inventory' },
      },
    ],
  },
  {
    id: '061',
    route: '/spare-parts',
    title: 'Spare Parts',
    subtitle: 'Spare parts catalogue with pricing and compatibility',
    icon: 'Wrench',
    action: { label: 'Add Part', icon: 'Plus' },
    stats: [
      { label: 'Parts Listed', value: 0, caption: 'In catalogue', highlight: true },
      { label: 'In Stock', value: 0, caption: 'Available', tone: 'info' },
      { label: 'Out of Stock', value: 0, caption: 'Needs reorder', tone: 'warning' },
      { label: 'Avg Lead Time', value: '0d', caption: 'From supplier' },
    ],
    sections: [
      {
        title: 'Parts Catalogue',
        searchable: true,
        columns: ['Part', 'SKU', 'OEM Number', 'Price', 'Stock', 'Supplier'],
        empty: { icon: 'Wrench', title: 'No spare parts listed yet' },
      },
    ],
  },
  {
    id: '063',
    route: '/internal-warehouse',
    title: 'Internal Warehouse',
    subtitle: 'Stock locations, bins and warehouse layout',
    icon: 'Warehouse',
    stats: [
      { label: 'Locations', value: 0, caption: 'Storage bins', highlight: true },
      { label: 'Items Stored', value: 0, caption: 'Total units', tone: 'info' },
      { label: 'Pending Picks', value: 0, caption: 'Job requests', tone: 'warning' },
      { label: 'Utilisation', value: '0%', caption: 'Space used' },
    ],
    sections: [
      {
        title: 'Warehouse Locations',
        searchable: true,
        columns: ['Location', 'Zone', 'Items', 'Capacity', 'Status'],
        empty: { icon: 'Warehouse', title: 'No warehouse locations defined' },
      },
    ],
  },
  {
    id: '068',
    route: '/suppliers',
    title: 'Suppliers',
    subtitle: 'Supplier directory with contacts, terms and ratings',
    icon: 'Building2',
    action: { label: 'Add Supplier', icon: 'Plus' },
    stats: [
      { label: 'Active Suppliers', value: 0, caption: 'In directory', highlight: true },
      { label: 'Preferred', value: 0, caption: 'Top-rated', tone: 'info' },
      { label: 'Overdue Payments', value: 0, caption: 'Past terms', tone: 'warning' },
      { label: 'Avg Lead Time', value: '0d', caption: 'Delivery' },
    ],
    sections: [
      {
        title: 'Supplier Directory',
        searchable: true,
        columns: ['Supplier', 'Contact', 'Category', 'Rating', 'Terms', 'Status'],
        empty: { icon: 'Building2', title: 'No suppliers added yet' },
      },
    ],
  },
]
