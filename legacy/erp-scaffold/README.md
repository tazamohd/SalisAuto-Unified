# SALIS AUTO Enterprise ERP

A professional, high-performance automotive ERP platform designed for world-class garage operations. This platform integrates advanced workshop management with AI-powered diagnostics, complete accounting, and real-time technical assistance.

## 🚀 Key Features

- **Workshop Management**: Comprehensive Job Card system with real-time status tracking (In Progress, QC, Ready, Completed).
- **AI-Powered Diagnostics**: Integrated Gemini 1.5 Flash models for predictive maintenance and service advice.
- **Full-Stack Accounting**: General Ledger, Journal Entries, and Saudi ZATCA-compliant e-invoicing.
- **Inventory & Assets**: Real-time spare parts inventory tracking and tool management.
- **Live Co-Pilot**: Hands-free technician assistant (simulated via Gemini Live API patterns).
- **Vehicle & Customer Registry**: Detailed history tracking for over 3,500+ vehicles.
- **Analytics Hub**: Performance metrics and operational data visualization.

## 🛠 Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS
- **Routing**: `wouter` (Lightweight SPA routing)
- **Icons**: `lucide-react`
- **Charts**: `recharts` & `d3`
- **Backend**: Express.js (Node.js)
- **AI Engine**: Google Gemini API (@google/genai)
- **Deployment**: Configured for Cloud Run / Containerized environments

## 📁 Project Structure

- `/src/pages/`: Modular page components (Dashboard, Job Cards, Accounting, etc.)
- `/src/components/`: Reusable UI elements (Sidebar, Header, etc.)
- `/server.ts`: Express backend proxying AI requests and serving static assets.
- `/services/`: Frontend API service layers.
- `/constants.tsx`: Global navigation and configuration schemas.

## 🚦 Getting Started

### Environment Variables
Create a `.env` file (see `.env.example`):
```env
GEMINI_API_KEY=your_api_key_here
```

### Development
```bash
npm install
npm run dev
```

### Production Build
```bash
npm run build
npm start
```

## 🔐 Security & Compliance
- **Server-Side AI**: All Gemini API keys are sequestered in the backend.
- **ZATCA Ready**: Invoicing logic includes TLV-encoded QR generation for Saudi Arabian tax compliance.
