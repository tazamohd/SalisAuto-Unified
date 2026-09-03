-- 0003_external_payload_pci_guard
--
-- Closes ADR-0002 / security-lead CRITICAL finding C-3: keeps the platform
-- out of PCI-DSS scope by rejecting `wallet_external_movements.rail_payload`
-- JSONB values that appear to contain a Primary Account Number (PAN).
--
-- Rule (intentionally blunt — service-layer scrubber is the real guard):
--   * stringify the payload
--   * find every digit run of length 13-19 (allowing single spaces or dashes
--     between digit groups, as cards are typically formatted)
--   * Luhn-check each candidate
--   * if ANY candidate passes Luhn, reject the INSERT/UPDATE
--
-- The trigger is a defense-in-depth backstop. The real contract is that the
-- service layer at `platform/wallet/external/scrub.ts` (Plan BP-WALLET-S2)
-- must redact PAN/CVV/expiry before calling INSERT. This trigger guarantees
-- that even if the scrubber is bypassed or buggy, the DB will not silently
-- accept card data.
--
-- False positives are possible (e.g. random 15-digit ID that happens to Luhn-
-- pass). The fix in that case is to scrub or reshape the payload in the
-- service layer — NEVER to relax the trigger. PCI scope is one-way.
--
-- Third of the security-hardening triggers tracked in
-- `platform/docs/program-plan.md` plan DB-S1.5 (CRITICAL finding C-3).

CREATE OR REPLACE FUNCTION wallet_external_payload_pci_check()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_payload_text text;
  v_candidate    text;
  v_digits       text;
  v_len          integer;
  v_sum          integer;
  v_d            integer;
  v_i            integer;
BEGIN
  IF NEW.rail_payload IS NULL THEN
    RETURN NEW;
  END IF;

  v_payload_text := NEW.rail_payload::text;

  FOR v_candidate IN
    SELECT (regexp_matches(v_payload_text, '[0-9][0-9 -]{11,35}[0-9]', 'g'))[1]
  LOOP
    -- Strip non-digit separators; what's left should be 13-19 digits to be
    -- a plausible PAN per ISO/IEC 7812.
    v_digits := regexp_replace(v_candidate, '[^0-9]', '', 'g');
    v_len := length(v_digits);

    IF v_len < 13 OR v_len > 19 THEN
      CONTINUE;
    END IF;

    -- Luhn (mod-10) check. Walk right-to-left; double every second digit
    -- and cast >9 back into single-digit by subtracting 9.
    v_sum := 0;
    FOR v_i IN 1 .. v_len LOOP
      v_d := substr(v_digits, v_len - v_i + 1, 1)::int;
      IF v_i % 2 = 0 THEN
        v_d := v_d * 2;
        IF v_d > 9 THEN
          v_d := v_d - 9;
        END IF;
      END IF;
      v_sum := v_sum + v_d;
    END LOOP;

    IF v_sum % 10 = 0 THEN
      RAISE EXCEPTION
        'wallet_external_movements.rail_payload appears to contain a card number (Luhn-passing %-digit sequence). Scrub PAN/CVV/expiry in the service layer before insert (security-lead C-3; see platform/wallet/external/scrub.ts).',
        v_len
        USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER wallet_external_movements_no_pci
  BEFORE INSERT OR UPDATE OF rail_payload ON wallet_external_movements
  FOR EACH ROW EXECUTE FUNCTION wallet_external_payload_pci_check();
