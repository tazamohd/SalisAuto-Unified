import type { FeatureDef } from '../types'

/** Feature-map definitions — AI, emerging platforms, documents & data,
 *  settings, tasks and tools.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const AI_PLATFORM_DEFS: readonly FeatureDef[] = [
  {
    id: '193',
    route: '/ai-automation',
    title: 'AI Automation',
    subtitle: 'AI-powered workflow automation and task routing',
    icon: 'Sparkles',
    stats: [
      { label: 'Active Automations', value: 0, caption: 'Running', highlight: true },
      { label: 'Tasks Automated', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Time Saved', value: '0h', caption: 'Estimated' },
      { label: 'Errors', value: 0, caption: 'Failed runs', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Automation Rules',
        searchable: true,
        columns: ['Rule', 'Trigger', 'Action', 'Runs', 'Status'],
        empty: { icon: 'Sparkles', title: 'No automation rules configured' },
      },
    ],
  },
  {
    id: '194',
    route: '/ai-chatbot',
    title: 'AI Chatbot',
    subtitle: 'Customer-facing chatbot for enquiries and booking',
    icon: 'Bot',
    stats: [
      { label: 'Conversations', value: 0, caption: 'This month', highlight: true },
      { label: 'Resolved', value: 0, caption: 'Without human', tone: 'info' },
      { label: 'Escalated', value: 0, caption: 'To agent', tone: 'warning' },
      { label: 'Satisfaction', value: '0%', caption: 'User rating' },
    ],
    sections: [
      {
        title: 'Recent Conversations',
        columns: ['Customer', 'Topic', 'Messages', 'Outcome', 'Date'],
        empty: { icon: 'Bot', title: 'No chatbot conversations yet' },
      },
    ],
  },
  {
    id: '195',
    route: '/ai-chatbot-assistant',
    title: 'AI Chatbot Assistant',
    subtitle: 'Internal AI assistant for staff queries',
    icon: 'MessageCircle',
    stats: [
      { label: 'Queries', value: 0, caption: 'This month', highlight: true },
      { label: 'Answered', value: 0, caption: 'Automatically', tone: 'info' },
      { label: 'Accuracy', value: '0%', caption: 'Correct answers' },
      { label: 'Avg Response', value: '0s', caption: 'Time' },
    ],
    sections: [
      {
        title: 'Recent Queries',
        columns: ['User', 'Query', 'Answer', 'Helpful', 'Date'],
        empty: { icon: 'MessageCircle', title: 'No queries recorded' },
      },
    ],
  },
  {
    id: '196',
    route: '/ai-service-advisor',
    title: 'AI Service Advisor',
    subtitle: 'AI-assisted service recommendations for customers',
    icon: 'Sparkles',
    stats: [
      { label: 'Recommendations', value: 0, caption: 'This month', highlight: true },
      { label: 'Accepted', value: 0, caption: 'By customer', tone: 'info' },
      { label: 'Revenue Generated', value: 'SAR 0.00', caption: 'From recommendations' },
      { label: 'Accuracy', value: '0%', caption: 'Relevant suggestions' },
    ],
    sections: [
      {
        title: 'AI Recommendations',
        columns: ['Customer', 'Vehicle', 'Recommendation', 'Confidence', 'Outcome'],
        empty: { icon: 'Sparkles', title: 'No recommendations generated yet' },
      },
    ],
  },
  {
    id: '199',
    route: '/smart-damage-assessment',
    title: 'Smart Damage Assessment',
    subtitle: 'AI-powered vehicle damage detection from photos',
    icon: 'Camera',
    action: { label: 'New Assessment', icon: 'Camera' },
    stats: [
      { label: 'Assessments', value: 0, caption: 'Completed', highlight: true },
      { label: 'Damage Detected', value: 0, caption: 'Findings', tone: 'warning' },
      { label: 'Accuracy', value: '0%', caption: 'Vs manual', tone: 'info' },
      { label: 'Time Saved', value: '0m', caption: 'Per assessment' },
    ],
    sections: [
      {
        title: 'Recent Assessments',
        columns: ['Vehicle', 'Photos', 'Findings', 'Severity', 'Date'],
        empty: { icon: 'Camera', title: 'No damage assessments recorded' },
      },
    ],
  },
  {
    id: '200',
    route: '/ml-fraud-detection',
    title: 'ML Fraud Detection',
    subtitle: 'Machine learning models to detect fraudulent claims',
    icon: 'ShieldAlert',
    stats: [
      { label: 'Claims Analysed', value: 0, caption: 'This month', highlight: true },
      { label: 'Flagged', value: 0, caption: 'Suspicious', tone: 'warning' },
      { label: 'Confirmed Fraud', value: 0, caption: 'This year' },
      { label: 'Model Accuracy', value: '0%', caption: 'Precision' },
    ],
    sections: [
      {
        title: 'Flagged Claims',
        columns: ['Claim', 'Customer', 'Risk Score', 'Indicators', 'Status'],
        empty: { icon: 'ShieldAlert', title: 'No claims flagged' },
      },
    ],
  },
  {
    id: '201',
    route: '/neural-network-prediction',
    title: 'Neural Network Prediction',
    subtitle: 'Deep learning predictions for demand and failure forecasting',
    icon: 'Brain',
    stats: [
      { label: 'Models Active', value: 0, caption: 'Running', highlight: true },
      { label: 'Predictions', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Accuracy', value: '0%', caption: 'Average' },
      { label: 'Data Points', value: 0, caption: 'Training set' },
    ],
    sections: [
      {
        title: 'Predictions',
        columns: ['Model', 'Type', 'Prediction', 'Confidence', 'Date'],
        empty: { icon: 'Brain', title: 'No predictions generated yet' },
      },
    ],
  },
  {
    id: '202',
    route: '/emerging-technologies',
    title: 'Emerging Technologies',
    subtitle: 'Overview of advanced technology integrations',
    icon: 'Rocket',
    stats: [
      { label: 'Technologies', value: 0, caption: 'Evaluated', highlight: true },
      { label: 'Active Pilots', value: 0, caption: 'In trial', tone: 'info' },
      { label: 'Production', value: 0, caption: 'Deployed' },
      { label: 'Planned', value: 0, caption: 'On roadmap' },
    ],
    sections: [
      {
        title: 'Technology Registry',
        columns: ['Technology', 'Category', 'Phase', 'Impact', 'Status'],
        empty: { icon: 'Rocket', title: 'No emerging technologies registered' },
      },
    ],
  },
  {
    id: '203',
    route: '/next-gen-technologies',
    title: 'NextGen Technologies',
    subtitle: 'Next-generation features and innovation pipeline',
    icon: 'Lightbulb',
    stats: [
      { label: 'In Pipeline', value: 0, caption: 'Features', highlight: true },
      { label: 'Beta', value: 0, caption: 'In testing', tone: 'info' },
      { label: 'Released', value: 0, caption: 'This year' },
      { label: 'Impact Score', value: '0/10', caption: 'Average' },
    ],
    sections: [
      {
        title: 'Innovation Pipeline',
        columns: ['Feature', 'Category', 'Phase', 'Priority', 'ETA'],
        empty: { icon: 'Lightbulb', title: 'No features in the pipeline' },
      },
    ],
  },
  {
    id: '204',
    route: '/io-t-dashboard',
    title: 'IoT Dashboard',
    subtitle: 'Internet of Things device monitoring and management',
    icon: 'Cpu',
    stats: [
      { label: 'Devices', value: 0, caption: 'Connected', highlight: true },
      { label: 'Online', value: 0, caption: 'Reporting', tone: 'info' },
      { label: 'Alerts', value: 0, caption: 'Active', tone: 'warning' },
      { label: 'Data Points', value: 0, caption: 'Last 24h' },
    ],
    sections: [
      {
        title: 'Connected Devices',
        searchable: true,
        columns: ['Device', 'Type', 'Location', 'Last Report', 'Status'],
        empty: { icon: 'Cpu', title: 'No IoT devices connected' },
      },
    ],
  },
  {
    id: '205',
    route: '/edge-computing',
    title: 'Edge Computing',
    subtitle: 'Edge nodes for low-latency data processing',
    icon: 'Server',
    stats: [
      { label: 'Edge Nodes', value: 0, caption: 'Deployed', highlight: true },
      { label: 'Processing', value: 0, caption: 'Requests/sec', tone: 'info' },
      { label: 'Latency', value: '0ms', caption: 'Average' },
      { label: 'Offline', value: 0, caption: 'Unreachable', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Edge Nodes',
        columns: ['Node', 'Location', 'Load', 'Latency', 'Status'],
        empty: { icon: 'Server', title: 'No edge nodes deployed' },
      },
    ],
  },
  {
    id: '206',
    route: '/digital-twin-viewer',
    title: 'Digital Twin Viewer',
    subtitle: 'Virtual representation of workshop and vehicle systems',
    icon: 'Layers',
    stats: [
      { label: 'Twins Active', value: 0, caption: 'Running', highlight: true },
      { label: 'Simulations', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Anomalies', value: 0, caption: 'Detected', tone: 'warning' },
      { label: 'Accuracy', value: '0%', caption: 'Model fit' },
    ],
    sections: [
      {
        title: 'Digital Twins',
        columns: ['Twin', 'Type', 'Real-World Asset', 'Last Sync', 'Status'],
        empty: { icon: 'Layers', title: 'No digital twins configured' },
      },
    ],
  },
  {
    id: '214',
    route: '/sustainable-energy-monitoring',
    title: 'Sustainable Energy Monitoring',
    subtitle: 'Track energy consumption and renewable energy usage',
    icon: 'Zap',
    stats: [
      { label: 'Energy Used', value: '0 kWh', caption: 'This month', highlight: true },
      { label: 'Renewable', value: '0%', caption: 'Of total', tone: 'info' },
      { label: 'Cost', value: 'SAR 0.00', caption: 'This month' },
      { label: 'CO₂ Saved', value: '0kg', caption: 'Vs grid only' },
    ],
    sections: [
      {
        title: 'Energy Sources',
        columns: ['Source', 'Type', 'Output', 'Cost', 'Status'],
        empty: { icon: 'Zap', title: 'No energy monitoring configured' },
      },
    ],
  },
  {
    id: '218',
    route: '/mobile-device-management',
    title: 'Mobile Device Management',
    subtitle: 'Manage company mobile devices and tablets',
    icon: 'Tablet',
    action: { label: 'Enrol Device', icon: 'Plus' },
    stats: [
      { label: 'Devices', value: 0, caption: 'Enrolled', highlight: true },
      { label: 'Online', value: 0, caption: 'Active now', tone: 'info' },
      { label: 'Policy Violations', value: 0, caption: 'This month', tone: 'warning' },
      { label: 'Updates Pending', value: 0, caption: 'Needs update' },
    ],
    sections: [
      {
        title: 'Managed Devices',
        searchable: true,
        columns: ['Device', 'User', 'OS', 'Last Seen', 'Compliance'],
        empty: { icon: 'Tablet', title: 'No devices enrolled' },
      },
    ],
  },
  {
    id: '219',
    route: '/document-management',
    title: 'Document Management',
    subtitle: 'Central document repository with version control',
    icon: 'FolderOpen',
    action: { label: 'Upload', icon: 'Upload' },
    stats: [
      { label: 'Documents', value: 0, caption: 'Stored', highlight: true },
      { label: 'Storage Used', value: '0 MB', caption: 'Total', tone: 'info' },
      { label: 'Shared', value: 0, caption: 'With teams' },
      { label: 'Recent', value: 0, caption: 'Added this week' },
    ],
    sections: [
      {
        title: 'Documents',
        searchable: true,
        columns: ['Name', 'Type', 'Size', 'Owner', 'Modified'],
        empty: { icon: 'FolderOpen', title: 'No documents uploaded' },
      },
    ],
  },
  {
    id: '220',
    route: '/document-ocr',
    title: 'Document OCR',
    subtitle: 'Optical character recognition for scanned documents',
    icon: 'FileSearch',
    action: { label: 'Scan Document', icon: 'ScanLine' },
    stats: [
      { label: 'Scanned', value: 0, caption: 'This month', highlight: true },
      { label: 'Accuracy', value: '0%', caption: 'Recognition', tone: 'info' },
      { label: 'Pending Review', value: 0, caption: 'Needs verification', tone: 'warning' },
      { label: 'Auto-Filed', value: 0, caption: 'Categorised' },
    ],
    sections: [
      {
        title: 'Recent Scans',
        columns: ['Document', 'Type', 'Pages', 'Accuracy', 'Date'],
        empty: { icon: 'FileSearch', title: 'No documents scanned' },
      },
    ],
  },
  {
    id: '221',
    route: '/data-import-export',
    title: 'Data Import Export',
    subtitle: 'Bulk data import and export operations',
    icon: 'ArrowUpDown',
    stats: [
      { label: 'Imports', value: 0, caption: 'This month', highlight: true },
      { label: 'Exports', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Failed', value: 0, caption: 'Errors', tone: 'warning' },
      { label: 'Records Processed', value: 0, caption: 'Total' },
    ],
    sections: [
      {
        title: 'Recent Operations',
        columns: ['Operation', 'Type', 'Records', 'Duration', 'Status'],
        empty: { icon: 'ArrowUpDown', title: 'No import/export operations' },
      },
    ],
  },
  {
    id: '222',
    route: '/data-backup',
    title: 'Data Backup',
    subtitle: 'Automated backup schedules and restore points',
    icon: 'HardDrive',
    action: { label: 'Backup Now', icon: 'Download' },
    stats: [
      { label: 'Last Backup', value: '—', caption: 'Timestamp', highlight: true },
      { label: 'Backups', value: 0, caption: 'Available', tone: 'info' },
      { label: 'Storage', value: '0 GB', caption: 'Used' },
      { label: 'Next Scheduled', value: '—', caption: 'Auto backup' },
    ],
    sections: [
      {
        title: 'Backup History',
        columns: ['Date', 'Type', 'Size', 'Duration', 'Status'],
        empty: { icon: 'HardDrive', title: 'No backups recorded' },
      },
    ],
  },
  {
    id: '224',
    route: '/user-profile',
    title: 'User Profile',
    subtitle: 'Personal profile settings and preferences',
    icon: 'User',
    stats: [
      { label: 'Role', value: '—', caption: 'Current', highlight: true },
      { label: 'Last Login', value: '—', caption: 'Date', tone: 'info' },
      { label: 'Sessions', value: 0, caption: 'Active' },
      { label: 'Member Since', value: '—', caption: 'Joined' },
    ],
    sections: [
      {
        title: 'Profile Details',
        columns: ['Field', 'Value'],
        empty: { icon: 'User', title: 'No profile information' },
      },
    ],
  },
  {
    id: '225',
    route: '/system-settings',
    title: 'System Settings',
    subtitle: 'Global system configuration and preferences',
    icon: 'Settings',
    stats: [
      { label: 'Modules', value: 0, caption: 'Enabled', highlight: true },
      { label: 'Users', value: 0, caption: 'Active', tone: 'info' },
      { label: 'Integrations', value: 0, caption: 'Connected' },
      { label: 'Last Updated', value: '—', caption: 'Config change' },
    ],
    sections: [
      {
        title: 'Settings',
        searchable: true,
        columns: ['Category', 'Setting', 'Value', 'Status'],
        empty: { icon: 'Settings', title: 'No settings to display' },
      },
    ],
  },
  {
    id: '226',
    route: '/user-settings',
    title: 'User Settings',
    subtitle: 'Personal preferences and notification settings',
    icon: 'UserCog',
    stats: [
      { label: 'Notifications', value: 0, caption: 'Channels active', highlight: true },
      { label: 'Language', value: '—', caption: 'Selected', tone: 'info' },
      { label: 'Theme', value: '—', caption: 'Current' },
      { label: 'Timezone', value: '—', caption: 'Set' },
    ],
    sections: [
      {
        title: 'Preferences',
        columns: ['Preference', 'Value'],
        empty: { icon: 'UserCog', title: 'No preferences configured' },
      },
    ],
  },
  {
    id: '228',
    route: '/security-settings',
    title: 'Security Settings',
    subtitle: 'Password policies, 2FA and session management',
    icon: 'Lock',
    stats: [
      { label: '2FA Enabled', value: '0%', caption: 'Of users', highlight: true },
      { label: 'Active Sessions', value: 0, caption: 'Current', tone: 'info' },
      { label: 'Failed Logins', value: 0, caption: 'This week', tone: 'warning' },
      { label: 'Locked Accounts', value: 0, caption: 'Currently' },
    ],
    sections: [
      {
        title: 'Security Policies',
        columns: ['Policy', 'Setting', 'Status'],
        empty: { icon: 'Lock', title: 'No security policies configured' },
      },
    ],
  },
  {
    id: '229',
    route: '/role-management',
    title: 'Role Management',
    subtitle: 'Define roles and assign permissions',
    icon: 'Shield',
    action: { label: 'New Role', icon: 'Plus' },
    stats: [
      { label: 'Roles', value: 0, caption: 'Defined', highlight: true },
      { label: 'Users Assigned', value: 0, caption: 'Total', tone: 'info' },
      { label: 'Custom Roles', value: 0, caption: 'Created' },
      { label: 'Permissions', value: 0, caption: 'Total configured' },
    ],
    sections: [
      {
        title: 'Roles',
        searchable: true,
        columns: ['Role', 'Users', 'Permissions', 'Created', 'Status'],
        empty: { icon: 'Shield', title: 'No roles defined' },
      },
    ],
  },
  {
    id: '230',
    route: '/tasks',
    title: 'Tasks',
    subtitle: 'Personal task list and assignments',
    icon: 'CheckSquare',
    action: { label: 'New Task', icon: 'Plus' },
    stats: [
      { label: 'My Tasks', value: 0, caption: 'Open', highlight: true },
      { label: 'Due Today', value: 0, caption: 'Urgent', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'This week', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past deadline' },
    ],
    sections: [
      {
        title: 'Task List',
        searchable: true,
        columns: ['Task', 'Priority', 'Assigned To', 'Due', 'Status'],
        empty: { icon: 'CheckSquare', title: 'No tasks' },
      },
    ],
  },
  {
    id: '231',
    route: '/task-management',
    title: 'Task Management',
    subtitle: 'Team task management with assignments and tracking',
    icon: 'ListTodo',
    action: { label: 'New Task', icon: 'Plus' },
    stats: [
      { label: 'Open Tasks', value: 0, caption: 'Total', highlight: true },
      { label: 'In Progress', value: 0, caption: 'Being worked on', tone: 'info' },
      { label: 'Overdue', value: 0, caption: 'Past deadline', tone: 'warning' },
      { label: 'Completed', value: 0, caption: 'This month' },
    ],
    sections: [
      {
        title: 'All Tasks',
        searchable: true,
        columns: ['Task', 'Assignee', 'Priority', 'Due', 'Status'],
        empty: { icon: 'ListTodo', title: 'No tasks created' },
      },
    ],
  },
  {
    id: '232',
    route: '/tools',
    title: 'Tools',
    subtitle: 'Utility tools and calculators',
    icon: 'Hammer',
    stats: [
      { label: 'Tools', value: 0, caption: 'Available', highlight: true },
      { label: 'Used Today', value: 0, caption: 'Sessions', tone: 'info' },
      { label: 'Favourites', value: 0, caption: 'Bookmarked' },
      { label: 'Recently Added', value: 0, caption: 'New tools' },
    ],
    sections: [
      {
        title: 'Available Tools',
        searchable: true,
        columns: ['Tool', 'Category', 'Description', 'Usage'],
        empty: { icon: 'Hammer', title: 'No tools available' },
      },
    ],
  },
  {
    id: '233',
    route: '/dashboard-widgets',
    title: 'Dashboard Widgets',
    subtitle: 'Customise your dashboard with drag-and-drop widgets',
    icon: 'LayoutGrid',
    action: { label: 'Add Widget', icon: 'Plus' },
    stats: [
      { label: 'Widgets', value: 0, caption: 'Available', highlight: true },
      { label: 'Active', value: 0, caption: 'On your dashboard', tone: 'info' },
      { label: 'Custom', value: 0, caption: 'User-created' },
      { label: 'Shared', value: 0, caption: 'From team' },
    ],
    sections: [
      {
        title: 'Widget Gallery',
        searchable: true,
        columns: ['Widget', 'Category', 'Description', 'Status'],
        empty: { icon: 'LayoutGrid', title: 'No widgets available' },
      },
    ],
  },
  {
    id: '234',
    route: '/sms-integration',
    title: 'SMS Integration',
    subtitle: 'SMS gateway configuration and message logs',
    icon: 'Smartphone',
    stats: [
      { label: 'Messages Sent', value: 0, caption: 'This month', highlight: true },
      { label: 'Delivered', value: '0%', caption: 'Success rate', tone: 'info' },
      { label: 'Failed', value: 0, caption: 'This month', tone: 'warning' },
      { label: 'Credits', value: 0, caption: 'Remaining' },
    ],
    sections: [
      {
        title: 'Message Log',
        searchable: true,
        columns: ['To', 'Content', 'Type', 'Sent', 'Status'],
        empty: { icon: 'Smartphone', title: 'No SMS messages sent' },
      },
    ],
  },
  {
    id: '235',
    route: '/sales-guide',
    title: 'Sales Guide',
    subtitle: 'Service pricing guide and upselling recommendations',
    icon: 'BookMarked',
    stats: [
      { label: 'Services', value: 0, caption: 'In guide', highlight: true },
      { label: 'Packages', value: 0, caption: 'Bundle offers', tone: 'info' },
      { label: 'Upsell Scripts', value: 0, caption: 'Available' },
      { label: 'Last Updated', value: '—', caption: 'Guide revision' },
    ],
    sections: [
      {
        title: 'Service Catalogue',
        searchable: true,
        columns: ['Service', 'Category', 'Price', 'Upsell Opportunity'],
        empty: { icon: 'BookMarked', title: 'No services in the guide' },
      },
    ],
  },
]
