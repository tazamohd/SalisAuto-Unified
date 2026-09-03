# Feature Specification: Remaining Portals Integration

**Feature Branch**: `001-remaining-portals`

**Created**: 2026-06-26

**Status**: Draft

**Input**: User description: "Build all portals remaining"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - AI Service Hub Portal (Priority: P1)

As a garage owner, I want a unified AI-powered portal where I can access chatbot assistance, predictive maintenance alerts, smart parts recommendations, and AI-generated service suggestions so that I can make data-driven decisions faster.

**Why this priority**: AI capabilities are a key differentiator for the platform and directly impact operational efficiency.

**Independent Test**: Can be fully tested by interacting with each AI feature (chatbot, predictions, recommendations) and verifying real responses from the backend AI service.

**Acceptance Scenarios**:

1. **Given** a garage owner is logged in, **When** they open the AI Chatbot, **Then** they receive streaming responses to automotive questions
2. **Given** a garage owner has vehicles in the system, **When** they view Predictive Maintenance, **Then** they see probability scores and risk levels for each vehicle
3. **Given** a garage owner has spare parts data, **When** they view Smart Parts, **Then** they see compatibility ratings and price comparisons
4. **Given** a garage owner has job cards, **When** they view AI Service Suggestions, **Then** they see cost/time estimates and service bundling recommendations

---

### User Story 2 - Business Intelligence Portal (Priority: P1)

As a garage manager, I want a comprehensive analytics portal with business intelligence dashboards, profit margin analysis, customer lifetime value tracking, and business heat maps so that I can monitor performance and identify growth opportunities.

**Why this priority**: Analytics directly impact business decisions and revenue optimization.

**Independent Test**: Can be fully tested by loading each analytics view and verifying real data from PostgreSQL aggregations.

**Acceptance Scenarios**:

1. **Given** a garage manager is logged in, **When** they open Business Intelligence, **Then** they see real revenue metrics, payment rates, and customer segmentation
2. **Given** a garage has completed jobs, **When** they view Profit Margin Analysis, **Then** they see margins grouped by service, technician, and customer
3. **Given** a garage has customer history, **When** they view Customer LTV, **Then** they see churn risk scores and customer segmentation
4. **Given** a garage has operational data, **When** they view Heat Maps, **Then** they see time-based demand patterns and peak hours

---

### User Story 3 - Integration Hub Portal (Priority: P2)

As a garage administrator, I want a centralized integration portal for accounting software connection, email marketing campaigns, social media management, video consultations, parts marketplace, and payment processing so that I can manage all external services from one place.

**Why this priority**: Integrations extend platform capabilities and connect to essential business tools.

**Independent Test**: Can be fully tested by connecting to each integration service and verifying data flow.

**Acceptance Scenarios**:

1. **Given** a garage admin is logged in, **When** they open Accounting Integration, **Then** they can connect QuickBooks/Xero and see sync status
2. **Given** a garage admin has customer emails, **When** they create an email campaign, **Then** the campaign is sent and engagement is tracked
3. **Given** a garage has social media accounts, **When** they post via Social Media Integration, **Then** posts appear on connected platforms
4. **Given** a customer needs remote consultation, **When** a garage schedules a Video Consultation, **Then** a meeting link is generated
5. **Given** a garage needs parts, **When** they search the Parts Marketplace, **Then** they see results from eBay/Amazon with pricing
6. **Given** a customer wants to pay online, **When** they use Stripe Payments, **Then** payment is processed securely

---

### User Story 4 - Technician Portal (Priority: P2)

As a garage manager, I want technicians to have accurate attendance tracking, access to service guides, and software resources so that I can manage workforce operations efficiently.

**Why this priority**: Technician portal directly impacts daily workshop operations and workforce management.

**Independent Test**: Can be fully tested by loading each technician portal page and verifying real data from HR and service template APIs.

**Acceptance Scenarios**:

1. **Given** a technician is logged in, **When** they view Attendance, **Then** they see their real attendance history from the HR module
2. **Given** a technician needs service information, **When** they view Service Guides, **Then** they see real service templates with procedures
3. **Given** a technician needs software access, **When** they view Technical Software, **Then** they see available software resources

---

### User Story 5 - Purchase & Operations Portal (Priority: P2)

As a purchase agent, I want a centralized portal for quotation management, payment tracking, delivery monitoring, and parts network dashboard so that I can manage procurement operations efficiently.

**Why this priority**: Purchase operations directly impact inventory availability and cost management.

**Independent Test**: Can be fully tested by loading each purchase agent page and verifying real data from existing API endpoints.

**Acceptance Scenarios**:

1. **Given** a purchase agent is logged in, **When** they view Quotation Management, **Then** they see real parts network quotations
2. **Given** a purchase agent has payments, **When** they view Payment Tracking, **Then** they see real payment records
3. **Given** a purchase agent has orders, **When** they view Delivery Tracking, **Then** they see real delivery status from parts network orders
4. **Given** a purchase agent needs live updates, **When** they view Live Delivery Tracking, **Then** they see real-time delivery status with auto-refresh
5. **Given** a purchase agent opens the dashboard, **When** they view Parts Network Dashboard, **Then** they see real statistics and recent activity
6. **Given** a purchase agent has tasks, **When** they view Task Inbox, **Then** they see their assigned tasks

---

### User Story 6 - Platform Admin & Emerging Technology (Priority: P3)

As a platform administrator, I want real platform statistics and emerging technology features so that I can monitor system health and offer cutting-edge services.

**Why this priority**: Platform admin needs accurate stats for decision-making; emerging technologies provide competitive advantage.

**Independent Test**: Can be fully tested by loading platform admin and emerging tech pages and verifying functionality.

**Acceptance Scenarios**:

1. **Given** a platform admin is logged in, **When** they view Platform Admin, **Then** they see real platform statistics and garage counts
2. **Given** a technician is performing a repair, **When** they open AR Repair Guide, **Then** they see step-by-step augmented reality instructions
3. **Given** a technician is working on a vehicle, **When** they activate AR Overlay, **Then** they see real-time data overlay on the vehicle
4. **Given** a customer wants vehicle history, **When** they view Blockchain Service History, **Then** they see immutable service records
5. **Given** a customer is browsing vehicles, **When** they enter VR Showroom, **Then** they can explore vehicles in a virtual environment

---

### Edge Cases

- What happens when the OpenAI API key is not configured? System should show demo/mock data with a clear indicator
- What happens when the accounting software connection fails? System should show connection error with retry option
- What happens when the parts marketplace returns no results? System should display "No parts found" with suggestions
- What happens when video consultation service is unavailable? System should offer alternative scheduling
- What happens when blockchain service is down? System should fall back to traditional service history

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: AI Chatbot MUST provide streaming responses to automotive questions using OpenAI GPT-5
- **FR-002**: Predictive Maintenance MUST display probability scores (0-100%) and risk levels for each vehicle
- **FR-003**: Smart Parts Recommendations MUST show compatibility ratings and price comparisons
- **FR-004**: AI Service Suggestions MUST provide cost/time estimates and service bundling
- **FR-005**: Business Intelligence Dashboard MUST display real revenue metrics from PostgreSQL
- **FR-006**: Profit Margin Analysis MUST calculate margins grouped by service, technician, and customer
- **FR-007**: Customer LTV Analysis MUST show churn risk scores and customer segmentation
- **FR-008**: Business Heat Maps MUST display time-based demand patterns and peak hours
- **FR-009**: Accounting Integration MUST support QuickBooks and OAuth connection flow
- **FR-010**: Email Marketing MUST support campaign creation, sending, and engagement tracking
- **FR-011**: Social Media Integration MUST support multi-platform posting and review management
- **FR-012**: Video Consultations MUST generate meeting links via Zoom/Teams
- **FR-013**: Parts Marketplace MUST search eBay/Amazon and display results with pricing
- **FR-014**: Stripe Payments MUST process payment intents and handle refunds
- **FR-015**: AR Repair Guide MUST display step-by-step augmented reality instructions
- **FR-016**: AR Overlay MUST show real-time data overlay during repairs
- **FR-017**: Blockchain Service History MUST display immutable service records
- **FR-018**: VR Showroom MUST provide virtual vehicle exploration
- **FR-019**: All pages MUST replace mock data with real API calls (except 6 mock-data pages: TaskInbox, AROverlay, ARRepairGuide, BlockchainServiceHistory, VRShowroom, TechnicalSoftware)
- **FR-020**: All pages MUST handle loading states and error conditions
- **FR-021**: All pages MUST support dark/light theme toggle
- **FR-022**: All pages MUST support Arabic RTL layout
- **FR-023**: Technician Attendance MUST integrate with HR attendance API (`/api/hr/attendance`)
- **FR-024**: Service Guides MUST integrate with service templates API (`/api/service-templates`)
- **FR-025**: Quotation Management MUST integrate with parts network quotations API (`/api/parts-network/quotations`)
- **FR-026**: Payment Tracking MUST integrate with payments API (`/api/payments`)
- **FR-027**: Delivery Tracking MUST integrate with parts network orders API (`/api/parts-network/orders`)
- **FR-028**: Live Delivery Tracking MUST poll parts network orders API with 30-second refresh
- **FR-029**: Parts Network Dashboard MUST integrate with parts network stats API (`/api/parts-network/stats`)
- **FR-030**: Platform Admin MUST integrate with platform admin stats API (`/api/platform-admin/stats`)

### Key Entities

- **AI Chat Session**: Conversation history with streaming responses
- **Predictive Maintenance Report**: Vehicle health predictions with probability scores
- **Parts Recommendation**: Compatibility ratings and price comparisons
- **Analytics Dashboard**: Revenue, profit, customer metrics
- **Email Campaign**: Campaign definition with engagement tracking
- **Social Media Post**: Multi-platform post with review responses
- **Video Consultation**: Meeting scheduling with recording
- **Parts Marketplace Order**: External parts search and ordering
- **Payment Transaction**: Stripe payment processing
- **AR/VR Experience**: Augmented/virtual reality content
- **Blockchain Record**: Immutable service history entry
- **Technician Attendance**: HR attendance records with check-in/check-out
- **Service Template**: Garage service templates with procedures
- **Quotation**: Parts network quotations with pricing
- **Payment Record**: Financial payment tracking
- **Delivery Order**: Parts network delivery orders with status
- **Platform Stats**: Platform-wide statistics and metrics

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 30 remaining pages load with real data from backend APIs within 2 seconds
- **SC-002**: AI Chatbot responses stream within 500ms of first token
- **SC-003**: Analytics dashboards display data calculated from actual database records
- **SC-004**: Integration connections establish within 5 seconds
- **SC-005**: Payment processing completes within 3 seconds
- **SC-006**: AR/VR features load within 3 seconds on supported devices
- **SC-007**: All pages pass type-check with zero TypeScript errors
- **SC-008**: All pages handle API errors gracefully with user-friendly messages
- **SC-009**: All pages support both dark and light themes
- **SC-010**: All pages support Arabic RTL layout without visual issues

## Assumptions

- OpenAI API key is configured for AI features (fallback to demo mode if not)
- Stripe API keys are configured for payment processing
- Twilio credentials are configured for SMS notifications
- Google OAuth is configured for calendar/email integration
- Backend AI service endpoints are already implemented and functional
- Database tables for all features already exist
- User has appropriate role-based access for each portal

## Scope Boundaries

- This specification covers frontend integration of existing backend services
- No new backend APIs are required (all endpoints already exist)
- No database schema changes are required
- Mobile app pages are excluded (covered in Phase 8)
- Core module pages (Dashboard, Customers, Vehicles, etc.) are excluded
- Total scope: 30 pages across 6 user stories (24 real API, 6 mock data)
