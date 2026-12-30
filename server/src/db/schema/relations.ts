/** Drizzle `relations()` declarations for the relational query API. */
import { relations } from 'drizzle-orm'
import { organizations } from './organizations'
import { branches, users } from './tenancy'
import { customers, vehicles } from './customers-vehicles'
import { approvalEvidence, approvalLinks, estimateLines, estimates } from './estimates-approvals'
import { invoiceLines, invoices } from './invoicing'
import { payments } from './payments'
import { purchaseOrderLines, purchaseOrders, requisitionLines, requisitions } from './procurement'

export const organizationRelations = relations(organizations, ({ many }) => ({
  branches: many(branches),
  users: many(users),
}))

export const invoiceRelations = relations(invoices, ({ many }) => ({
  lines: many(invoiceLines),
  payments: many(payments),
}))

export const estimateRelations = relations(estimates, ({ many }) => ({
  lines: many(estimateLines),
  approvalLinks: many(approvalLinks),
}))

export const approvalLinkRelations = relations(approvalLinks, ({ many }) => ({
  evidence: many(approvalEvidence),
}))

export const approvalEvidenceRelations = relations(approvalEvidence, ({ one }) => ({
  link: one(approvalLinks, {
    fields: [approvalEvidence.approvalLinkId],
    references: [approvalLinks.id],
  }),
}))

export const requisitionRelations = relations(requisitions, ({ many }) => ({
  lines: many(requisitionLines),
}))

export const purchaseOrderRelations = relations(purchaseOrders, ({ many }) => ({
  lines: many(purchaseOrderLines),
}))

export const customerRelations = relations(customers, ({ many }) => ({
  vehicles: many(vehicles),
}))
