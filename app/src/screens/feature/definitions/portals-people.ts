import type { FeatureDef } from '../types'

/** Feature-map definitions — Client portal, customer app, portal, business
 *  intelligence and HR.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const PORTALS_PEOPLE_DEFS: readonly FeatureDef[] = [
  {
    id: '108',
    route: '/client-portal-dashboard',
    title: 'Client Portal Dashboard',
    subtitle: 'Overview of your vehicles and service activities',
    icon: 'LayoutDashboard',
    stats: [
      { label: 'My Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'Upcoming Services', value: 0, caption: 'Scheduled', tone: 'info' },
      { label: 'Active Reminders', value: 0, caption: 'Maintenance alerts' },
      { label: 'Pending Payments', value: 0, caption: 'Awaiting payment', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Upcoming Services',
        subtitle: 'Your scheduled appointments',
        columns: ['Vehicle', 'Service', 'Date', 'Status'],
        empty: { icon: 'Calendar', title: 'No upcoming services', description: 'Book your first appointment.' },
      },
      {
        title: 'Recent Invoices',
        subtitle: 'Your latest service invoices',
        columns: ['Invoice', 'Vehicle', 'Amount', 'Date', 'Status'],
        empty: { icon: 'FileText', title: 'No invoices yet' },
      },
    ],
  },
  {
    id: '109',
    route: '/client-portal-vehicles',
    title: 'Client Portal Vehicles',
    subtitle: 'Your registered vehicles and their details',
    icon: 'Car',
    action: { label: 'Add Vehicle', icon: 'Plus' },
    stats: [
      { label: 'My Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'In Service', value: 0, caption: 'Currently at workshop', tone: 'info' },
      { label: 'Due Service', value: 0, caption: 'Maintenance due', tone: 'warning' },
      { label: 'Insurance Expiring', value: 0, caption: 'Within 30 days' },
    ],
    sections: [
      {
        title: 'My Vehicles',
        columns: ['Vehicle', 'Plate', 'Year', 'Last Service', 'Next Service'],
        empty: { icon: 'Car', title: 'No vehicles registered', description: 'Add your first vehicle to get started.' },
      },
    ],
  },
  {
    id: '110',
    route: '/client-portal-appointments',
    title: 'Client Portal Appointments',
    subtitle: 'Book and manage your service appointments',
    icon: 'CalendarDays',
    action: { label: 'Book Service', icon: 'Plus' },
    stats: [
      { label: 'Upcoming', value: 0, caption: 'Booked', highlight: true },
      { label: 'Confirmed', value: 0, caption: 'By garage', tone: 'info' },
      { label: 'Pending', value: 0, caption: 'Awaiting confirmation', tone: 'warning' },
      { label: 'Past Visits', value: 0, caption: 'Completed' },
    ],
    sections: [
      {
        title: 'Appointments',
        columns: ['Date', 'Time', 'Vehicle', 'Service', 'Branch', 'Status'],
        empty: { icon: 'CalendarDays', title: 'No appointments', description: 'Book a service for your vehicle.' },
      },
    ],
  },
  {
    id: '111',
    route: '/client-portal-invoices',
    title: 'Client Portal Invoices',
    subtitle: 'View and pay your service invoices',
    icon: 'Receipt',
    stats: [
      { label: 'Total Invoices', value: 0, caption: 'All time', highlight: true },
      { label: 'Outstanding', value: 'SAR 0.00', caption: 'Unpaid', tone: 'warning' },
      { label: 'Paid', value: 'SAR 0.00', caption: 'This year', tone: 'info' },
      { label: 'Last Payment', value: '—', caption: 'Date' },
    ],
    sections: [
      {
        title: 'Invoices',
        searchable: true,
        columns: ['Invoice', 'Vehicle', 'Date', 'Amount', 'Status'],
        empty: { icon: 'Receipt', title: 'No invoices' },
      },
    ],
  },
  {
    id: '112',
    route: '/client-portal-profile',
    title: 'Client Portal Profile',
    subtitle: 'Your account details and preferences',
    icon: 'User',
    stats: [
      { label: 'Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'Total Visits', value: 0, caption: 'All time', tone: 'info' },
      { label: 'Loyalty Points', value: 0, caption: 'Available' },
      { label: 'Member Since', value: '—', caption: 'Join date' },
    ],
    sections: [
      {
        title: 'Account Information',
        columns: ['Field', 'Value'],
        empty: { icon: 'User', title: 'Profile not complete' },
      },
    ],
  },
  {
    id: '113',
    route: '/client-portal-service-history',
    title: 'Client Portal Service History',
    subtitle: 'Complete service history for all your vehicles',
    icon: 'History',
    stats: [
      { label: 'Total Services', value: 0, caption: 'Completed', highlight: true },
      { label: 'This Year', value: 0, caption: 'Services', tone: 'info' },
      { label: 'Total Spent', value: 'SAR 0.00', caption: 'All time' },
      { label: 'Avg Visit Cost', value: 'SAR 0.00', caption: 'Per service' },
    ],
    sections: [
      {
        title: 'Service Records',
        searchable: true,
        columns: ['Date', 'Vehicle', 'Service', 'Technician', 'Cost'],
        empty: { icon: 'History', title: 'No service history yet' },
      },
    ],
  },
  {
    id: '114',
    route: '/client-portal-live-tracking',
    title: 'Client Portal Live Tracking',
    subtitle: 'Track your vehicle service in real time',
    icon: 'Radio',
    stats: [
      { label: 'Active Services', value: 0, caption: 'In progress', highlight: true },
      { label: 'Current Stage', value: '—', caption: 'Service step', tone: 'info' },
      { label: 'Estimated Ready', value: '—', caption: 'Completion time' },
      { label: 'Updates', value: 0, caption: 'Today' },
    ],
    sections: [
      {
        title: 'Live Status',
        columns: ['Vehicle', 'Service', 'Stage', 'Started', 'Est. Complete'],
        empty: { icon: 'Radio', title: 'No vehicles currently in service' },
      },
    ],
  },
  {
    id: '115',
    route: '/client-portal-reminders',
    title: 'Client Portal Reminders',
    subtitle: 'Service reminders and maintenance alerts',
    icon: 'Bell',
    stats: [
      { label: 'Active Reminders', value: 0, caption: 'Set up', highlight: true },
      { label: 'Due Soon', value: 0, caption: 'Within 30 days', tone: 'warning' },
      { label: 'Overdue', value: 0, caption: 'Past due date', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'Actioned' },
    ],
    sections: [
      {
        title: 'Reminders',
        columns: ['Vehicle', 'Service', 'Due Date', 'Priority', 'Status'],
        empty: { icon: 'Bell', title: 'No active reminders', description: 'Set up a reminder for your next service.' },
      },
    ],
  },
  {
    id: '116',
    route: '/client-portal-review-chat',
    title: 'Client Portal Review & Chat',
    subtitle: 'Leave reviews and chat with your service advisor',
    icon: 'MessageSquare',
    stats: [
      { label: 'My Reviews', value: 0, caption: 'Submitted', highlight: true },
      { label: 'Open Chats', value: 0, caption: 'Active conversations', tone: 'info' },
      { label: 'Unread Messages', value: 0, caption: 'New', tone: 'warning' },
      { label: 'Avg Response', value: '—', caption: 'From garage' },
    ],
    sections: [
      {
        title: 'Recent Conversations',
        columns: ['Subject', 'With', 'Last Message', 'Status'],
        empty: { icon: 'MessageSquare', title: 'No conversations yet' },
      },
    ],
  },
  {
    id: '118',
    route: '/customer-app-booking',
    title: 'Customer App Booking',
    subtitle: 'Book a service appointment from the mobile app',
    icon: 'CalendarPlus',
    stats: [
      { label: 'Available Slots', value: 0, caption: 'This week', highlight: true },
      { label: 'My Bookings', value: 0, caption: 'Upcoming', tone: 'info' },
      { label: 'Nearest Branch', value: '—', caption: 'Distance' },
      { label: 'Est. Wait', value: '—', caption: 'At nearest branch' },
    ],
    sections: [
      {
        title: 'Your Bookings',
        columns: ['Date', 'Vehicle', 'Service', 'Branch', 'Status'],
        empty: { icon: 'CalendarPlus', title: 'No bookings yet', description: 'Book your first service appointment.' },
      },
    ],
  },
  {
    id: '119',
    route: '/customer-app-vehicles',
    title: 'Customer App Vehicles',
    subtitle: 'Manage your vehicles from the mobile app',
    icon: 'Car',
    action: { label: 'Add Vehicle', icon: 'Plus' },
    stats: [
      { label: 'My Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'Active Service', value: 0, caption: 'In workshop', tone: 'info' },
      { label: 'Service Due', value: 0, caption: 'Maintenance needed', tone: 'warning' },
      { label: 'Total Services', value: 0, caption: 'All time' },
    ],
    sections: [
      {
        title: 'My Vehicles',
        columns: ['Vehicle', 'Plate', 'Year', 'Status', 'Next Service'],
        empty: { icon: 'Car', title: 'No vehicles added', description: 'Add your vehicle to start booking services.' },
      },
    ],
  },
  {
    id: '120',
    route: '/customer-app-payments',
    title: 'Customer App Payments',
    subtitle: 'Pay invoices and manage payment methods',
    icon: 'CreditCard',
    stats: [
      { label: 'Outstanding', value: 'SAR 0.00', caption: 'Amount due', highlight: true },
      { label: 'Paid This Year', value: 'SAR 0.00', caption: 'Total', tone: 'info' },
      { label: 'Payment Methods', value: 0, caption: 'Saved cards' },
      { label: 'Last Payment', value: '—', caption: 'Date' },
    ],
    sections: [
      {
        title: 'Payment History',
        searchable: true,
        columns: ['Date', 'Invoice', 'Amount', 'Method', 'Status'],
        empty: { icon: 'CreditCard', title: 'No payment history' },
      },
    ],
  },
  {
    id: '122',
    route: '/portal-dashboard',
    title: 'Portal Dashboard',
    subtitle: 'Unified portal overview for external users',
    icon: 'LayoutDashboard',
    stats: [
      { label: 'Active Services', value: 0, caption: 'In progress', highlight: true },
      { label: 'Upcoming', value: 0, caption: 'Scheduled', tone: 'info' },
      { label: 'Pending Actions', value: 0, caption: 'Needs attention', tone: 'warning' },
      { label: 'Messages', value: 0, caption: 'Unread' },
    ],
    sections: [
      {
        title: 'Recent Activity',
        columns: ['Date', 'Type', 'Details', 'Status'],
        empty: { icon: 'LayoutDashboard', title: 'No activity yet' },
      },
    ],
  },
  {
    id: '123',
    route: '/portal-appointments',
    title: 'Portal Appointments',
    subtitle: 'Manage service appointments through the portal',
    icon: 'CalendarDays',
    action: { label: 'Book Appointment', icon: 'Plus' },
    stats: [
      { label: 'Upcoming', value: 0, caption: 'Booked', highlight: true },
      { label: 'Confirmed', value: 0, caption: 'By garage', tone: 'info' },
      { label: 'Pending', value: 0, caption: 'Awaiting confirmation', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'Past visits' },
    ],
    sections: [
      {
        title: 'Appointments',
        columns: ['Date', 'Time', 'Vehicle', 'Service', 'Status'],
        empty: { icon: 'CalendarDays', title: 'No appointments' },
      },
    ],
  },
  {
    id: '124',
    route: '/portal-invoices',
    title: 'Portal Invoices',
    subtitle: 'View and pay invoices through the portal',
    icon: 'Receipt',
    stats: [
      { label: 'Total Invoices', value: 0, caption: 'All time', highlight: true },
      { label: 'Outstanding', value: 'SAR 0.00', caption: 'Unpaid', tone: 'warning' },
      { label: 'Paid', value: 'SAR 0.00', caption: 'This year', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past due' },
    ],
    sections: [
      {
        title: 'Invoices',
        searchable: true,
        columns: ['Invoice', 'Date', 'Amount', 'Due Date', 'Status'],
        empty: { icon: 'Receipt', title: 'No invoices' },
      },
    ],
  },
  {
    id: '125',
    route: '/portal-vehicles',
    title: 'Portal Vehicles',
    subtitle: 'Registered vehicles visible through the portal',
    icon: 'Car',
    action: { label: 'Add Vehicle', icon: 'Plus' },
    stats: [
      { label: 'Vehicles', value: 0, caption: 'Registered', highlight: true },
      { label: 'In Service', value: 0, caption: 'At workshop', tone: 'info' },
      { label: 'Service Due', value: 0, caption: 'Maintenance needed', tone: 'warning' },
      { label: 'Total Services', value: 0, caption: 'All time' },
    ],
    sections: [
      {
        title: 'My Vehicles',
        columns: ['Vehicle', 'Plate', 'Year', 'Last Service', 'Status'],
        empty: { icon: 'Car', title: 'No vehicles registered' },
      },
    ],
  },
  {
    id: '126',
    route: '/portal-communications',
    title: 'Portal Communications',
    subtitle: 'Messages and notifications through the portal',
    icon: 'MessageCircle',
    stats: [
      { label: 'Unread', value: 0, caption: 'Messages', highlight: true },
      { label: 'Conversations', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Notifications', value: 0, caption: 'This week' },
      { label: 'Avg Response', value: '—', caption: 'From garage' },
    ],
    sections: [
      {
        title: 'Messages',
        columns: ['From', 'Subject', 'Date', 'Status'],
        empty: { icon: 'MessageCircle', title: 'No messages' },
      },
    ],
  },
  {
    id: '129',
    route: '/business-intelligence',
    title: 'Business Intelligence',
    subtitle: 'Data-driven insights for strategic decision making',
    icon: 'Brain',
    stats: [
      { label: 'Revenue', value: 'SAR 0.00', caption: 'This month', highlight: true },
      { label: 'Growth', value: '0%', caption: 'Month-over-month', tone: 'info' },
      { label: 'Active Customers', value: 0, caption: 'This quarter' },
      { label: 'Avg Ticket', value: 'SAR 0.00', caption: 'Per job' },
    ],
    sections: [
      {
        title: 'Key Metrics',
        columns: ['Metric', 'Current', 'Previous', 'Change', 'Trend'],
        empty: { icon: 'Brain', title: 'Not enough data for insights yet' },
      },
    ],
  },
  {
    id: '130',
    route: '/business-intelligence-dashboard',
    title: 'Business Intelligence Dashboard',
    subtitle: 'Executive-level analytics and KPI tracking',
    icon: 'BarChart3',
    stats: [
      { label: 'Revenue', value: 'SAR 0.00', caption: 'MTD', highlight: true },
      { label: 'Jobs', value: 0, caption: 'Completed MTD', tone: 'info' },
      { label: 'Margin', value: '0%', caption: 'Gross profit' },
      { label: 'NPS', value: 0, caption: 'Net promoter score' },
    ],
    sections: [
      {
        title: 'Performance Overview',
        columns: ['KPI', 'Target', 'Actual', 'Variance'],
        empty: { icon: 'BarChart3', title: 'No performance data available' },
      },
    ],
  },
  {
    id: '131',
    route: '/business-heatmaps',
    title: 'Business Heatmaps',
    subtitle: 'Visual heatmaps of revenue, traffic and service demand',
    icon: 'Flame',
    stats: [
      { label: 'Peak Hour', value: '—', caption: 'Busiest time', highlight: true },
      { label: 'Peak Day', value: '—', caption: 'Busiest day', tone: 'info' },
      { label: 'Quietest Hour', value: '—', caption: 'Lowest traffic' },
      { label: 'Data Points', value: 0, caption: 'Analysed' },
    ],
    sections: [
      {
        title: 'Demand by Time',
        columns: ['Time Slot', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        empty: { icon: 'Flame', title: 'Not enough data for heatmaps yet' },
      },
    ],
  },
  {
    id: '132',
    route: '/profit-analysis',
    title: 'Profit Analysis',
    subtitle: 'Revenue, cost and margin analysis across services',
    icon: 'PieChart',
    stats: [
      { label: 'Gross Profit', value: 'SAR 0.00', caption: 'This month', highlight: true },
      { label: 'Margin', value: '0%', caption: 'Average', tone: 'info' },
      { label: 'Highest Margin', value: '—', caption: 'Service type' },
      { label: 'Lowest Margin', value: '—', caption: 'Needs review', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Profit by Service',
        columns: ['Service', 'Revenue', 'Cost', 'Profit', 'Margin'],
        empty: { icon: 'PieChart', title: 'No profit data available' },
      },
    ],
  },
  {
    id: '133',
    route: '/kpi-dashboard',
    title: 'KPI Dashboard',
    subtitle: 'Key performance indicators at a glance',
    icon: 'Target',
    stats: [
      { label: 'On Target', value: 0, caption: 'KPIs met', highlight: true },
      { label: 'At Risk', value: 0, caption: 'Below target', tone: 'warning' },
      { label: 'Critical', value: 0, caption: 'Far below', tone: 'warning' },
      { label: 'Not Tracked', value: 0, caption: 'No data yet' },
    ],
    sections: [
      {
        title: 'KPI Summary',
        columns: ['KPI', 'Target', 'Actual', 'Status', 'Trend'],
        empty: { icon: 'Target', title: 'No KPIs configured yet' },
      },
    ],
  },
  {
    id: '134',
    route: '/productivity-tracker',
    title: 'Productivity Tracker',
    subtitle: 'Team and individual productivity metrics',
    icon: 'Gauge',
    stats: [
      { label: 'Team Efficiency', value: '0%', caption: 'This month', highlight: true },
      { label: 'Jobs/Tech/Day', value: 0, caption: 'Average', tone: 'info' },
      { label: 'Idle Time', value: '0%', caption: 'Non-billable', tone: 'warning' },
      { label: 'Utilisation', value: '0%', caption: 'Billable hours' },
    ],
    sections: [
      {
        title: 'Productivity by Team Member',
        searchable: true,
        columns: ['Employee', 'Role', 'Jobs', 'Hours', 'Efficiency', 'Trend'],
        empty: { icon: 'Gauge', title: 'No productivity data yet' },
      },
    ],
  },
  {
    id: '135',
    route: '/hr-management',
    title: 'HR Management',
    subtitle: 'Human resources administration and employee management',
    icon: 'Users',
    stats: [
      { label: 'Total Staff', value: 0, caption: 'Active employees', highlight: true },
      { label: 'On Leave', value: 0, caption: 'Today', tone: 'info' },
      { label: 'Open Positions', value: 0, caption: 'Hiring', tone: 'warning' },
      { label: 'Avg Tenure', value: '0y', caption: 'Years' },
    ],
    sections: [
      {
        title: 'Employees',
        searchable: true,
        columns: ['Name', 'Role', 'Department', 'Joined', 'Status'],
        empty: { icon: 'Users', title: 'No employees registered' },
      },
    ],
  },
  {
    id: '136',
    route: '/staff-directory',
    title: 'Staff Directory',
    subtitle: 'Employee contact directory and organisational chart',
    icon: 'Contact',
    stats: [
      { label: 'Employees', value: 0, caption: 'In directory', highlight: true },
      { label: 'Departments', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Branches', value: 0, caption: 'Locations' },
      { label: 'New Hires', value: 0, caption: 'This month' },
    ],
    sections: [
      {
        title: 'Directory',
        searchable: true,
        columns: ['Name', 'Role', 'Department', 'Phone', 'Email'],
        empty: { icon: 'Contact', title: 'No staff in directory' },
      },
    ],
  },
  {
    id: '137',
    route: '/staff-scheduling',
    title: 'Staff Scheduling',
    subtitle: 'Shift planning and staff rotation schedules',
    icon: 'CalendarClock',
    action: { label: 'Create Schedule', icon: 'Plus' },
    stats: [
      { label: 'Scheduled', value: 0, caption: 'This week', highlight: true },
      { label: 'Unassigned Shifts', value: 0, caption: 'Needs coverage', tone: 'warning' },
      { label: 'Overtime', value: 0, caption: 'Hours projected', tone: 'warning' },
      { label: 'Time Off', value: 0, caption: 'Approved this week' },
    ],
    sections: [
      {
        title: 'Weekly Schedule',
        columns: ['Employee', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        empty: { icon: 'CalendarClock', title: 'No schedules created yet' },
      },
    ],
  },
  {
    id: '138',
    route: '/staff-performance-review',
    title: 'Staff Performance Review',
    subtitle: 'Performance evaluations and review cycles',
    icon: 'ClipboardCheck',
    action: { label: 'Start Review', icon: 'Plus' },
    stats: [
      { label: 'Reviews Due', value: 0, caption: 'This quarter', highlight: true },
      { label: 'Completed', value: 0, caption: 'This cycle', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past deadline', tone: 'warning' },
      { label: 'Avg Score', value: '0.0', caption: 'Out of 5' },
    ],
    sections: [
      {
        title: 'Review Cycles',
        columns: ['Employee', 'Reviewer', 'Period', 'Score', 'Status'],
        empty: { icon: 'ClipboardCheck', title: 'No performance reviews scheduled' },
      },
    ],
  },
  {
    id: '139',
    route: '/timesheet-management',
    title: 'Timesheet Management',
    subtitle: 'Employee timesheet submissions and approvals',
    icon: 'Clock',
    stats: [
      { label: 'Pending Approval', value: 0, caption: 'Timesheets', highlight: true },
      { label: 'Submitted', value: 0, caption: 'This period', tone: 'info' },
      { label: 'Rejected', value: 0, caption: 'Needs revision', tone: 'warning' },
      { label: 'Total Hours', value: 0, caption: 'This period' },
    ],
    sections: [
      {
        title: 'Timesheets',
        searchable: true,
        columns: ['Employee', 'Period', 'Hours', 'Submitted', 'Status'],
        empty: { icon: 'Clock', title: 'No timesheets submitted' },
      },
    ],
  },
  {
    id: '140',
    route: '/timeclock-payroll',
    title: 'Timeclock Payroll',
    subtitle: 'Time clock data integrated with payroll processing',
    icon: 'Timer',
    stats: [
      { label: 'Clocked In', value: 0, caption: 'Right now', highlight: true },
      { label: 'Total Hours', value: 0, caption: 'This pay period', tone: 'info' },
      { label: 'Overtime', value: 0, caption: 'Hours', tone: 'warning' },
      { label: 'Exceptions', value: 0, caption: 'Missed punches' },
    ],
    sections: [
      {
        title: 'Payroll Hours',
        searchable: true,
        columns: ['Employee', 'Regular', 'Overtime', 'Total', 'Status'],
        empty: { icon: 'Timer', title: 'No timeclock data for this period' },
      },
    ],
  },
  {
    id: '141',
    route: '/payroll-management',
    title: 'Payroll Management',
    subtitle: 'Salary processing, deductions and payslips',
    icon: 'Wallet',
    action: { label: 'Run Payroll', icon: 'Play' },
    stats: [
      { label: 'Payroll Total', value: 'SAR 0.00', caption: 'This month', highlight: true },
      { label: 'Employees', value: 0, caption: 'On payroll', tone: 'info' },
      { label: 'Pending', value: 0, caption: 'Awaiting approval', tone: 'warning' },
      { label: 'Last Run', value: '—', caption: 'Date' },
    ],
    sections: [
      {
        title: 'Payroll Register',
        searchable: true,
        columns: ['Employee', 'Base Salary', 'Allowances', 'Deductions', 'Net Pay', 'Status'],
        empty: { icon: 'Wallet', title: 'No payroll data' },
      },
    ],
  },
  {
    id: '142',
    route: '/leave-requests',
    title: 'Leave Requests',
    subtitle: 'Employee leave applications and approval workflow',
    icon: 'CalendarOff',
    action: { label: 'New Request', icon: 'Plus' },
    stats: [
      { label: 'Pending', value: 0, caption: 'Awaiting approval', highlight: true },
      { label: 'Approved', value: 0, caption: 'This month', tone: 'info' },
      { label: 'On Leave Today', value: 0, caption: 'Employees' },
      { label: 'Rejected', value: 0, caption: 'This month', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Leave Requests',
        searchable: true,
        columns: ['Employee', 'Type', 'From', 'To', 'Days', 'Status'],
        empty: { icon: 'CalendarOff', title: 'No leave requests' },
      },
    ],
  },
  {
    id: '143',
    route: '/training-lms',
    title: 'Training LMS',
    subtitle: 'Learning management system for staff training',
    icon: 'GraduationCap',
    action: { label: 'New Course', icon: 'Plus' },
    stats: [
      { label: 'Courses', value: 0, caption: 'Available', highlight: true },
      { label: 'Enrolled', value: 0, caption: 'Active learners', tone: 'info' },
      { label: 'Completed', value: 0, caption: 'This month' },
      { label: 'Overdue', value: 0, caption: 'Past deadline', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Training Courses',
        searchable: true,
        columns: ['Course', 'Category', 'Duration', 'Enrolled', 'Completion Rate'],
        empty: { icon: 'GraduationCap', title: 'No training courses configured' },
      },
    ],
  },
]
