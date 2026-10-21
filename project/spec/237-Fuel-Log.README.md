
  # Screen 237: Fuel Log

  ## Overview
  **Purpose**: Record what each vehicle was put in, and reconcile the fills against the previous one.
  **Primary User Roles**: Owner, Fleet Manager, Service Advisor
  **Navigation Path**: Fleet > Fuel Log

  ## Layout Diagram
  ```text
  +----------------------------------------------------------+
  |  SALIS AUTO LOGO              [Global Search] [Notifications] [User Profile] |
  +----------------------------------------------------------+
  | Sidebar | Header: Fuel Log                                   |
  |         | Breadcrumb: Fleet > Fuel Log                      |
  | Nav     +--------------------------------------------------+
  | Group   | [Fills] [Flagged] [Above tank size] [Backwards]   |
  | Item 1  +--------------------------------------------------+
  | Item 2  |              Reconciliation table                 |
  | Item 3  |                                                  |
  |         |                                                  |
  +---------+--------------------------------------------------+
  ```

  ## Key UI Sections
  1. **Sidebar Navigation**: Resizable navigation bar providing access to all platform modules, grouped by workflow.
  2. **Global Header**: Contains search, language toggle, notification bell, and user profile menu.
  3. **Reconciliation panel**: The fills that do not add up — an odometer that went backwards on the same vehicle, and more litres than that vehicle's recorded tank size. Unmeasured vehicles are counted separately, never as passing.
  4. **Fills table**: Every fill, with its litres, price per litre, total, odometer, driver and station.

  ## User Actions & Flows
  - **Import a fuel file**: Paste a CSV of fills. The file is checked first and nothing is written until every row passes; a plate that names no vehicle in the caller's scope is reported against its line.
  - **Search**: Find a fill by vehicle, station or driver.
  - **Read the reconciliation**: See which fills contradict the previous fill on the same car.
  - **Role-Specific Access**: Content is filtered based on the active user's role permissions.

  ## Related Screens
  - Vehicle List
  - Loaner Vehicles
  - Odometer Readings

  ## Use Case Scenarios
  1. **Standard Workflow**: A service advisor imports a month of fuel receipts and the fills appear per vehicle.
  2. **Reconciliation**: A fleet manager reviews the flagged fills — an odometer that dropped between two fills of one car, or a fill larger than the tank.
  3. **Reporting**: Management reviews the spend per vehicle on this screen.
