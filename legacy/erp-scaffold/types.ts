
export type UserRole = 'Admin' | 'Manager' | 'Technician' | 'Accountant' | 'Advisor';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  nationalId?: string;
}

export interface Vehicle {
  id: string;
  customerId: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  plate: string;
  mileage: number;
}

export enum JobStatus {
  Draft = 'Draft',
  Pending = 'Pending',
  InProgress = 'In Progress',
  QC = 'Quality Check',
  Completed = 'Completed',
  Invoiced = 'Invoiced'
}

export interface JobCard {
  id: string;
  jobNumber: string;
  customerId: string;
  vehicleId: string;
  technicianId?: string;
  status: JobStatus;
  description: string;
  totalAmount: number;
  createdAt: string;
}

export interface Account {
  id: string;
  code: string;
  name: string;
  type: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  balance: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  description: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: number;
  status: 'Draft' | 'Posted';
}
