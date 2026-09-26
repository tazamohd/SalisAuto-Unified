import type { FeatureDef } from '../types'

/** Feature-map definitions — Emerging tech, AI hub, enterprise / quality, video
 *  / consultation and vehicle storage / towing.
 *
 *  One slice of `FEATURE_DEFS` (see `../definitions.ts`), which concatenates
 *  the slices in their original order. */
export const EMERGING_ENTERPRISE_DEFS: readonly FeatureDef[] = [
  // ── Emerging tech ─────────────────────────────────────────────────────────
  {
    id: '046',
    route: '/computer-vision-qc',
    title: 'Computer Vision QC',
    subtitle: 'Automated visual checks on completed work',
    icon: 'ScanEye',
    stats: [
      { label: 'Inspections', value: 0, caption: 'Processed', highlight: true },
      { label: 'Passed', value: 0, caption: 'No defects found', tone: 'info' },
      { label: 'Flagged', value: 0, caption: 'Needs human review', tone: 'warning' },
      { label: 'Avg Confidence', value: '0%', caption: 'Model certainty' },
    ],
    sections: [
      {
        title: 'Recent Inspections',
        columns: ['Job Card', 'Vehicle', 'Check', 'Result', 'Confidence'],
        empty: { icon: 'ScanEye', title: 'No vision inspections yet' },
      },
    ],
  },
  {
    id: '144',
    route: '/wearable-integration',
    title: 'Wearable Integration',
    subtitle: 'Smartwatch and wearable device connectivity for technicians',
    icon: 'Watch',
    stats: [
      { label: 'Paired Devices', value: 0, caption: 'Connected', highlight: true },
      { label: 'Active Now', value: 0, caption: 'Online', tone: 'info' },
      { label: 'Alerts Sent', value: 0, caption: 'Today' },
      { label: 'Disconnected', value: 0, caption: 'Needs pairing', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Paired Wearables',
        columns: ['Device', 'Type', 'Technician', 'Last Sync', 'Status'],
        empty: {
          icon: 'Watch',
          title: 'No wearable devices paired',
          description: 'Pair a smartwatch or wearable to push job alerts to technicians.',
        },
      },
    ],
  },
  {
    id: '197',
    route: '/voice-commands',
    title: 'Voice Commands',
    subtitle: 'Voice-activated controls for hands-free workshop operations',
    icon: 'Mic',
    stats: [
      { label: 'Commands Today', value: 0, caption: 'Processed', highlight: true },
      { label: 'Recognised', value: 0, caption: 'Successful', tone: 'info' },
      { label: 'Failed', value: 0, caption: 'Not understood', tone: 'warning' },
      { label: 'Active Stations', value: 0, caption: 'Listening' },
    ],
    sections: [
      {
        title: 'Command History',
        columns: ['Command', 'User', 'Confidence', 'Action Taken', 'Time'],
        empty: {
          icon: 'Mic',
          title: 'No voice commands recorded',
          description: 'Connect a microphone device to enable voice control.',
        },
      },
    ],
  },
  {
    id: '198',
    route: '/voice-command-interface',
    title: 'Voice Command Interface',
    subtitle: 'Configuration and training for the voice recognition system',
    icon: 'MicVocal',
    stats: [
      { label: 'Custom Commands', value: 0, caption: 'Defined', highlight: true },
      { label: 'Recognition Rate', value: '0%', caption: 'Accuracy', tone: 'info' },
      { label: 'Pending Training', value: 0, caption: 'Unconfirmed samples', tone: 'warning' },
      { label: 'Languages', value: 0, caption: 'Configured' },
    ],
    sections: [
      {
        title: 'Command Definitions',
        searchable: true,
        columns: ['Command Phrase', 'Action', 'Language', 'Accuracy', 'Status'],
        empty: {
          icon: 'MicVocal',
          title: 'No voice commands configured',
          description: 'Define command phrases and map them to workshop actions.',
        },
      },
    ],
  },
  {
    id: '207',
    route: '/drone-inspection',
    title: 'Drone Inspection',
    subtitle: 'Aerial vehicle and roof inspections via connected drones',
    icon: 'Plane',
    stats: [
      { label: 'Inspections', value: 0, caption: 'Completed', highlight: true },
      { label: 'Drones Online', value: 0, caption: 'Available', tone: 'info' },
      { label: 'In Flight', value: 0, caption: 'Active missions' },
      { label: 'Maintenance Due', value: 0, caption: 'Drone service', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Inspection Missions',
        columns: ['Mission', 'Vehicle / Area', 'Drone', 'Operator', 'Status'],
        empty: {
          icon: 'Plane',
          title: 'No drone inspections recorded',
          description: 'Register a drone and operator to schedule aerial inspections.',
        },
      },
    ],
  },
  {
    id: '208',
    route: '/ar-repair-guide',
    title: 'AR Repair Guide',
    subtitle: 'Augmented reality overlays guiding technicians through repairs',
    icon: 'Glasses',
    stats: [
      { label: 'Guides Available', value: 0, caption: 'Published', highlight: true },
      { label: 'Sessions Today', value: 0, caption: 'AR sessions', tone: 'info' },
      { label: 'Avg Completion', value: '0%', caption: 'Steps finished' },
      { label: 'Devices Offline', value: 0, caption: 'Needs connection', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Repair Guides',
        searchable: true,
        columns: ['Guide', 'Vehicle Model', 'Steps', 'Uses', 'Status'],
        empty: {
          icon: 'Glasses',
          title: 'No AR repair guides available',
          description: 'Connect an AR headset and upload repair guides to get started.',
        },
      },
    ],
  },
  {
    id: '209',
    route: '/ar-overlay',
    title: 'AR Overlay',
    subtitle: 'Real-time augmented reality data overlaid on the workshop view',
    icon: 'ScanLine',
    stats: [
      { label: 'Active Overlays', value: 0, caption: 'Running', highlight: true },
      { label: 'Connected Devices', value: 0, caption: 'AR headsets', tone: 'info' },
      { label: 'Data Feeds', value: 0, caption: 'Streaming' },
      { label: 'Errors', value: 0, caption: 'Feed failures', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Overlay Sessions',
        columns: ['Session', 'Technician', 'Device', 'Data Feed', 'Status'],
        empty: {
          icon: 'ScanLine',
          title: 'No AR overlay sessions',
          description: 'Pair an AR-capable device to project live data onto the workshop view.',
        },
      },
    ],
  },
  {
    id: '210',
    route: '/vr-showroom',
    title: 'VR Showroom',
    subtitle: 'Virtual reality experience for vehicle and service presentation',
    icon: 'Monitor',
    stats: [
      { label: 'VR Sessions', value: 0, caption: 'This month', highlight: true },
      { label: 'Showroom Assets', value: 0, caption: 'Published', tone: 'info' },
      { label: 'Avg Duration', value: '0m', caption: 'Per session' },
      { label: 'Headsets Offline', value: 0, caption: 'Not connected', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Showroom Experiences',
        searchable: true,
        columns: ['Experience', 'Category', 'Views', 'Rating', 'Status'],
        empty: {
          icon: 'Monitor',
          title: 'No VR showroom experiences configured',
          description: 'Connect a VR headset and publish showroom content to begin.',
        },
      },
    ],
  },
  {
    id: '211',
    route: '/blockchain-service-history',
    title: 'Blockchain Service History',
    subtitle: 'Tamper-proof service records stored on a distributed ledger',
    icon: 'Link',
    stats: [
      { label: 'Records On-Chain', value: 0, caption: 'Verified', highlight: true },
      { label: 'Pending Write', value: 0, caption: 'Awaiting confirmation', tone: 'info' },
      { label: 'Failed Writes', value: 0, caption: 'Needs retry', tone: 'warning' },
      { label: 'Verifications', value: 0, caption: 'Third-party lookups' },
    ],
    sections: [
      {
        title: 'On-Chain Records',
        searchable: true,
        columns: ['Vehicle', 'Service', 'Block', 'Timestamp', 'Status'],
        empty: {
          icon: 'Link',
          title: 'No service records on the blockchain',
          description: 'Configure a blockchain node connection to start writing records.',
        },
      },
    ],
  },
  {
    id: '212',
    route: '/smart-contracts',
    title: 'Smart Contracts',
    subtitle: 'Automated service agreements executed on the blockchain',
    icon: 'FileCheck',
    stats: [
      { label: 'Active Contracts', value: 0, caption: 'Deployed', highlight: true },
      { label: 'Executed', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Pending Approval', value: 0, caption: 'Awaiting sign-off', tone: 'warning' },
      { label: 'Total Value', value: 'SAR 0.00', caption: 'Under contract' },
    ],
    sections: [
      {
        title: 'Contracts',
        searchable: true,
        columns: ['Contract', 'Customer', 'Vehicle', 'Value', 'Status'],
        empty: {
          icon: 'FileCheck',
          title: 'No smart contracts deployed',
          description: 'A blockchain node connection is required to deploy contracts.',
        },
      },
    ],
  },
  {
    id: '213',
    route: '/quantum-computing',
    title: 'Quantum Computing',
    subtitle: 'Quantum-accelerated optimisation for scheduling and logistics',
    icon: 'Atom',
    stats: [
      { label: 'Jobs Submitted', value: 0, caption: 'To quantum backend', highlight: true },
      { label: 'Completed', value: 0, caption: 'Results returned', tone: 'info' },
      { label: 'Queued', value: 0, caption: 'Waiting for QPU' },
      { label: 'Errors', value: 0, caption: 'Failed runs', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Quantum Jobs',
        columns: ['Job', 'Problem Type', 'Qubits', 'Runtime', 'Status'],
        empty: {
          icon: 'Atom',
          title: 'No quantum computing jobs submitted',
          description: 'Connect to a quantum computing service to submit optimisation jobs.',
        },
      },
    ],
  },
  {
    id: '215',
    route: '/digital-signage',
    title: 'Digital Signage',
    subtitle: 'Lobby and workshop display screens showing queue and status',
    icon: 'MonitorPlay',
    stats: [
      { label: 'Displays', value: 0, caption: 'Registered', highlight: true },
      { label: 'Online', value: 0, caption: 'Broadcasting', tone: 'info' },
      { label: 'Content Items', value: 0, caption: 'In playlist' },
      { label: 'Offline', value: 0, caption: 'No signal', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Display Devices',
        columns: ['Display', 'Location', 'Content', 'Last Heartbeat', 'Status'],
        empty: {
          icon: 'MonitorPlay',
          title: 'No digital signage displays registered',
          description: 'Register a display device and assign content playlists.',
        },
      },
    ],
  },
  {
    id: '217',
    route: '/security-cameras',
    title: 'Security Cameras',
    subtitle: 'CCTV feeds and motion alerts across the workshop and yard',
    icon: 'Cctv',
    stats: [
      { label: 'Cameras', value: 0, caption: 'Installed', highlight: true },
      { label: 'Online', value: 0, caption: 'Streaming', tone: 'info' },
      { label: 'Alerts Today', value: 0, caption: 'Motion events' },
      { label: 'Offline', value: 0, caption: 'No feed', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Camera Feeds',
        columns: ['Camera', 'Location', 'Resolution', 'Last Frame', 'Status'],
        empty: {
          icon: 'Cctv',
          title: 'No security cameras connected',
          description: 'Connect CCTV cameras via RTSP or ONVIF to monitor the premises.',
        },
      },
    ],
  },

  {
    id: '034',
    route: '/telematics-integration',
    title: 'Telematics Integration',
    subtitle: 'Connected devices streaming vehicle data',
    icon: 'Satellite',
    stats: [
      { label: 'Devices', value: 0, caption: 'Registered', highlight: true },
      { label: 'Reporting', value: 0, caption: 'Online now', tone: 'info' },
      { label: 'Silent', value: 0, caption: 'No recent data', tone: 'warning' },
      { label: 'Data Points', value: 0, caption: 'Last 24h' },
    ],
    sections: [
      {
        title: 'Connected Devices',
        columns: ['Device', 'Vehicle', 'Provider', 'Last Report', 'Status'],
        empty: { icon: 'Satellite', title: 'No telematics devices connected' },
      },
    ],
  },

  // ── AI hub ────────────────────────────────────────────────────────────────
  {
    id: '057',
    route: '/smart-parts-recommender',
    title: 'Smart Parts Recommender',
    subtitle: 'Suggested parts for a job from history and vehicle fitment',
    icon: 'Lightbulb',
    stats: [
      { label: 'Suggestions', value: 0, caption: 'This month', highlight: true },
      { label: 'Accepted', value: 0, caption: 'Added to jobs', tone: 'info' },
      { label: 'Fitment Conflicts', value: 0, caption: 'Blocked', tone: 'warning' },
      { label: 'Accuracy', value: '0%', caption: 'Accepted / suggested' },
    ],
    sections: [
      {
        title: 'Recent Suggestions',
        columns: ['Job Card', 'Vehicle', 'Part', 'Confidence', 'Outcome'],
        empty: { icon: 'Lightbulb', title: 'No recommendations yet' },
      },
    ],
  },
  {
    id: '059',
    route: '/smart-inventory-forecasting',
    title: 'Smart Inventory Forecasting',
    subtitle: 'Projected parts demand from booking and service trends',
    icon: 'LineChart',
    stats: [
      { label: 'SKUs Forecast', value: 0, caption: 'Modelled', highlight: true },
      { label: 'Shortfalls Predicted', value: 0, caption: 'Next 30 days', tone: 'warning' },
      { label: 'Overstock', value: 0, caption: 'Above need', tone: 'info' },
      { label: 'Forecast Horizon', value: '30d', caption: 'Rolling window' },
    ],
    sections: [
      {
        title: 'Forecast',
        searchable: true,
        columns: ['Part', 'SKU', 'On Hand', 'Projected Need', 'Gap'],
        empty: { icon: 'LineChart', title: 'Not enough history to forecast yet' },
      },
    ],
  },
  {
    id: '018',
    route: '/routing-optimizer',
    title: 'Routing Optimizer',
    subtitle: 'Efficient routes for mobile service and vehicle collection',
    icon: 'Route',
    stats: [
      { label: 'Routes Planned', value: 0, caption: 'Today', highlight: true },
      { label: 'Stops', value: 0, caption: 'Scheduled', tone: 'info' },
      { label: 'Distance Saved', value: '0 km', caption: 'Versus manual' },
      { label: 'Late Risk', value: 0, caption: 'Stops at risk', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Planned Routes',
        columns: ['Route', 'Driver', 'Stops', 'Distance', 'Window'],
        empty: { icon: 'Route', title: 'No routes planned' },
      },
    ],
  },

  // ── Enterprise / quality ──────────────────────────────────────────────────
  {
    id: '045',
    route: '/quality-control',
    title: 'Quality Control',
    subtitle: 'QC outcomes across jobs, technicians and branches',
    icon: 'ShieldCheck',
    stats: [
      { label: 'Checks This Month', value: 0, caption: 'Completed', highlight: true },
      { label: 'Passed First Time', value: '0%', caption: 'Right first time', tone: 'info' },
      { label: 'Returned to Repair', value: 0, caption: 'Failed QC', tone: 'warning' },
      { label: 'Avg Turnaround', value: '0h', caption: 'Repair to sign-off' },
    ],
    sections: [
      {
        title: 'Recent Checks',
        columns: ['Job Card', 'Vehicle', 'Technician', 'Inspector', 'Result'],
        empty: { icon: 'ShieldCheck', title: 'No quality checks recorded yet' },
      },
    ],
  },
  {
    id: '042',
    route: '/service-templates',
    title: 'Service Templates',
    subtitle: 'Reusable job definitions with standard parts and labour times',
    icon: 'ClipboardList',
    action: { label: 'New Template', icon: 'Plus' },
    stats: [
      { label: 'Templates', value: 0, caption: 'Defined', highlight: true },
      { label: 'Used This Month', value: 0, caption: 'Applied to jobs', tone: 'info' },
      { label: 'Needs Review', value: 0, caption: 'Stale pricing', tone: 'warning' },
      { label: 'Avg Labour Hours', value: '0.0', caption: 'Across templates' },
    ],
    sections: [
      {
        title: 'Templates',
        searchable: true,
        columns: ['Template', 'Category', 'Parts', 'Labour Hours', 'Price'],
        empty: { icon: 'ClipboardList', title: 'No service templates yet' },
      },
    ],
  },
  {
    id: '044',
    route: '/live-service-tracking',
    title: 'Live Service Tracking',
    subtitle: 'Real-time job progress shared with the customer',
    icon: 'Radio',
    stats: [
      { label: 'Tracked Jobs', value: 0, caption: 'In progress', highlight: true },
      { label: 'Customers Watching', value: 0, caption: 'Live viewers', tone: 'info' },
      { label: 'Behind Schedule', value: 0, caption: 'Past estimate', tone: 'warning' },
      { label: 'Updates Sent', value: 0, caption: 'Today' },
    ],
    sections: [
      {
        title: 'Live Jobs',
        columns: ['Job Card', 'Vehicle', 'Stage', 'Elapsed', 'Estimate'],
        empty: { icon: 'Radio', title: 'No jobs currently in progress' },
      },
    ],
  },

  // ── Video / consultation ──────────────────────────────────────────────────
  {
    id: '049',
    route: '/video-estimates',
    title: 'Video Estimates',
    subtitle: 'Estimates supported by a technician video walkthrough',
    icon: 'Video',
    stats: [
      { label: 'Video Estimates', value: 0, caption: 'Sent', highlight: true },
      { label: 'Viewed', value: 0, caption: 'By customer', tone: 'info' },
      { label: 'Approved', value: 0, caption: 'After viewing' },
      { label: 'Awaiting Response', value: 0, caption: 'No reply yet', tone: 'warning' },
    ],
    sections: [
      {
        title: 'Sent Estimates',
        columns: ['Estimate', 'Customer', 'Vehicle', 'Sent', 'Status'],
        empty: { icon: 'Video', title: 'No video estimates sent yet' },
      },
    ],
  },
  {
    id: '050',
    route: '/video-consultations',
    title: 'Video Consultations',
    subtitle: 'Remote diagnosis calls with customers',
    icon: 'VideoIcon',
    action: { label: 'Start Call', icon: 'Video' },
    stats: [
      { label: 'Consultations', value: 0, caption: 'This month', highlight: true },
      { label: 'Converted to Jobs', value: 0, caption: 'Booked after call', tone: 'info' },
      { label: 'Missed', value: 0, caption: 'No-shows', tone: 'warning' },
      { label: 'Avg Duration', value: '0m', caption: 'Per call' },
    ],
    sections: [
      {
        title: 'Scheduled Calls',
        columns: ['Customer', 'Vehicle', 'Scheduled', 'Advisor', 'Status'],
        empty: { icon: 'VideoIcon', title: 'No consultations scheduled' },
      },
    ],
  },

  // ── Vehicle storage / towing ──────────────────────────────────────────────
  {
    id: '026',
    route: '/vehicle-storage',
    title: 'Vehicle Storage',
    subtitle: 'Vehicles held on site beyond their service window',
    icon: 'Warehouse',
    stats: [
      { label: 'In Storage', value: 0, caption: 'Vehicles', highlight: true },
      { label: 'Chargeable', value: 0, caption: 'Past free period', tone: 'info' },
      { label: 'Over 30 Days', value: 0, caption: 'Needs escalation', tone: 'warning' },
      { label: 'Storage Revenue', value: 'SAR 0.00', caption: 'This month' },
    ],
    sections: [
      {
        title: 'Stored Vehicles',
        searchable: true,
        columns: ['Vehicle', 'Plate', 'Owner', 'Since', 'Days'],
        empty: { icon: 'Warehouse', title: 'No vehicles in storage' },
      },
    ],
  },
  {
    id: '033',
    route: '/towing-services',
    title: 'Towing Services',
    subtitle: 'Recovery jobs and partner tow operators',
    icon: 'Truck',
    action: { label: 'Request Tow', icon: 'Plus' },
    stats: [
      { label: 'Active Requests', value: 0, caption: 'In progress', highlight: true },
      { label: 'Completed', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Delayed', value: 0, caption: 'Past ETA', tone: 'warning' },
      { label: 'Avg Response', value: '0m', caption: 'Request to arrival' },
    ],
    sections: [
      {
        title: 'Tow Requests',
        columns: ['Reference', 'Vehicle', 'Pickup', 'Operator', 'Status'],
        empty: { icon: 'Truck', title: 'No tow requests' },
      },
    ],
  },
  {
    id: '030',
    route: '/tire-management',
    title: 'Tire Management',
    subtitle: 'Tread depth, rotation schedules and seasonal storage',
    icon: 'CircleDot',
    stats: [
      { label: 'Tire Sets Tracked', value: 0, caption: 'Registered', highlight: true },
      { label: 'Due for Rotation', value: 0, caption: 'This month', tone: 'info' },
      { label: 'Below Legal Tread', value: 0, caption: 'Replace now', tone: 'warning' },
      { label: 'In Storage', value: 0, caption: 'Seasonal sets' },
    ],
    sections: [
      {
        title: 'Tire Sets',
        searchable: true,
        columns: ['Vehicle', 'Plate', 'Position', 'Tread', 'Status'],
        empty: { icon: 'CircleDot', title: 'No tire sets tracked yet' },
      },
    ],
  },
]
