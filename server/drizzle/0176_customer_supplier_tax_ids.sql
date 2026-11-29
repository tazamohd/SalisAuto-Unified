-- Live audit M4 / M12: tax identity on the two trading masters.
--
-- Suppliers (M4): an input-VAT claim is made against the supplier's VAT
-- registration number, and the commercial registration names the legal entity
-- behind it. Customers (M12): a corporate customer's VAT registration is the
-- buyer VAT a B2B e-invoice carries; individuals have neither.
--
-- Nullable on purpose — both directories hold rows opened before the
-- documents arrive, and `partners` (0151) already stores the same pair the
-- same way. Shape (VAT: 15 digits starting and ending with 3; CR: 10 digits)
-- is enforced by the contract's `vatNumber`/`crNumber` validators at the API
-- boundary, as it is for partners and supplier bills; no CHECK here, so a
-- legacy import that predates the validator can still be read and corrected.
ALTER TABLE "suppliers" ADD COLUMN "vat_number" varchar(15);
ALTER TABLE "suppliers" ADD COLUMN "cr_number" varchar(10);
ALTER TABLE "customers" ADD COLUMN "vat_number" varchar(15);
ALTER TABLE "customers" ADD COLUMN "cr_number" varchar(10);
