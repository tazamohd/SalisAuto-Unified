#!/usr/bin/env python3
"""Fail-closed marketing economics calculator for Task 08.

This program uses only the Python standard library. It reads an explicit JSON
input located within this Task 08 output or work directory and writes a JSON
result to standard output. It does not make network, database, LLM, package,
or external-service calls and it never writes files.

All real operating amounts must be supplied as decimal strings or integers.
Unknown is null. A planned budget, price hypothesis, missing value, or zero
customer denominator is never converted into an actual CAC result.
"""

from __future__ import annotations

import argparse
import json
import sys
import unittest
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Mapping, Optional, Sequence, Tuple

MONEY_QUANTUM = Decimal("0.01")
RATIO_QUANTUM = Decimal("0.0001")
MONTHS_PER_YEAR = Decimal("12")


class InputValidationError(ValueError):
    """Raised when a supplied JSON input is malformed or outside Task 08."""


def is_mapping(value: Any) -> bool:
    return isinstance(value, Mapping)


def decimal_input(value: Any, field_name: str) -> Optional[Decimal]:
    """Parse one optional decimal input without accepting binary floats or booleans."""
    if value is None:
        return None
    if isinstance(value, bool) or isinstance(value, float):
        raise InputValidationError(
            f"{field_name} must be a decimal string or integer, not boolean/float."
        )
    if not isinstance(value, (str, int, Decimal)):
        raise InputValidationError(
            f"{field_name} must be a decimal string or integer, or null."
        )
    try:
        parsed = Decimal(str(value))
    except (InvalidOperation, ValueError) as error:
        raise InputValidationError(f"{field_name} is not a valid decimal.") from error
    if not parsed.is_finite():
        raise InputValidationError(f"{field_name} must be finite.")
    return parsed


def count_input(value: Any, field_name: str) -> Optional[Decimal]:
    """Parse an optional whole-number count while retaining Decimal arithmetic."""
    parsed = decimal_input(value, field_name)
    if parsed is None:
        return None
    if parsed != parsed.to_integral_value():
        raise InputValidationError(f"{field_name} must be a whole-number count.")
    return parsed


def money_text(value: Decimal) -> str:
    """Format output money only after all internal Decimal arithmetic is complete."""
    return format(value.quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP), "f")


def ratio_text(value: Decimal) -> str:
    """Format a ratio to four decimal places only at output presentation."""
    return format(value.quantize(RATIO_QUANTUM, rounding=ROUND_HALF_UP), "f")


def empty_section(model: Mapping[str, Any], name: str) -> Mapping[str, Any]:
    value = model.get(name)
    if value is None:
        return {}
    if not is_mapping(value):
        raise InputValidationError(f"{name} must be an object when supplied.")
    return value


def unavailable(status: str, missing_inputs: Sequence[str]) -> dict[str, Any]:
    return {"status": status, "missing_inputs": list(missing_inputs)}


def compute_cac(section: Mapping[str, Any], cost_key: str) -> Tuple[dict[str, Any], Optional[Decimal]]:
    """Compute CAC only with actual same-basis cost and a positive acquired count."""
    cost = decimal_input(section.get(cost_key), cost_key)
    acquired = count_input(section.get("new_paid_customers"), "new_paid_customers")
    missing = []
    if cost is None:
        missing.append(cost_key)
    if acquired is None:
        missing.append("new_paid_customers")
    if missing:
        return unavailable("unavailable_missing_inputs", missing), None
    if cost < 0:
        return {"status": "invalid_negative_actual_acquisition_cost"}, None
    if acquired < 0:
        return {"status": "invalid_negative_acquired_customers"}, None
    if acquired == 0:
        return {"status": "unavailable_zero_acquired_customers", "missing_inputs": []}, None
    cac = cost / acquired
    return (
        {
            "status": "available",
            "actual_acquisition_cost_sar": money_text(cost),
            "new_paid_customers": format(acquired, "f"),
            "cac_sar": money_text(cac),
        },
        cac,
    )


def compute_account_economics(section: Mapping[str, Any]) -> dict[str, Any]:
    """Compute contribution and margin only for actual same-period account inputs."""
    revenue = decimal_input(section.get("actual_recurring_revenue_sar"), "actual_recurring_revenue_sar")
    direct_cost = decimal_input(
        section.get("actual_direct_cost_to_serve_sar"), "actual_direct_cost_to_serve_sar"
    )
    active_accounts = count_input(section.get("active_paid_accounts"), "active_paid_accounts")
    missing = []
    if revenue is None:
        missing.append("actual_recurring_revenue_sar")
    if direct_cost is None:
        missing.append("actual_direct_cost_to_serve_sar")
    if active_accounts is None:
        missing.append("active_paid_accounts")
    if missing:
        return unavailable("unavailable_missing_inputs", missing)
    if revenue < 0:
        return {"status": "invalid_negative_recurring_revenue"}
    if direct_cost < 0:
        return {"status": "invalid_negative_direct_cost_to_serve"}
    if active_accounts < 0:
        return {"status": "invalid_negative_active_paid_accounts"}
    if active_accounts == 0:
        return {"status": "unavailable_zero_active_paid_accounts", "missing_inputs": []}
    if revenue == 0:
        return {"status": "unavailable_zero_recurring_revenue", "missing_inputs": []}

    contribution = revenue - direct_cost
    margin = contribution / revenue
    contribution_per_account = contribution / active_accounts
    status = "available" if contribution > 0 else "nonviable_nonpositive_contribution"
    return {
        "status": status,
        "actual_recurring_revenue_sar": money_text(revenue),
        "actual_direct_cost_to_serve_sar": money_text(direct_cost),
        "monthly_contribution_sar": money_text(contribution),
        "contribution_margin_ratio": ratio_text(margin),
        "active_paid_accounts": format(active_accounts, "f"),
        "monthly_contribution_per_active_paid_account_sar": money_text(contribution_per_account),
    }


def compute_payback(
    section: Mapping[str, Any], period_cac: Optional[Decimal]
) -> dict[str, Any]:
    """Compute months to pay back CAC only with positive monthly contribution."""
    supplied_cac = decimal_input(section.get("cac_sar"), "cac_sar")
    monthly_revenue = decimal_input(
        section.get("monthly_recurring_revenue_per_acquired_customer_sar"),
        "monthly_recurring_revenue_per_acquired_customer_sar",
    )
    monthly_direct_cost = decimal_input(
        section.get("monthly_direct_cost_to_serve_per_acquired_customer_sar"),
        "monthly_direct_cost_to_serve_per_acquired_customer_sar",
    )

    cac = supplied_cac if supplied_cac is not None else period_cac
    cac_basis = "explicit_payback_cac" if supplied_cac is not None else "derived_same_run_period_cac"
    missing = []
    if cac is None:
        missing.append("cac_sar_or_available_period_cac")
    if monthly_revenue is None:
        missing.append("monthly_recurring_revenue_per_acquired_customer_sar")
    if monthly_direct_cost is None:
        missing.append("monthly_direct_cost_to_serve_per_acquired_customer_sar")
    if missing:
        return unavailable("unavailable_missing_inputs", missing)
    if cac < 0:
        return {"status": "invalid_negative_cac"}
    if monthly_revenue < 0:
        return {"status": "invalid_negative_monthly_recurring_revenue"}
    if monthly_direct_cost < 0:
        return {"status": "invalid_negative_monthly_direct_cost_to_serve"}

    monthly_contribution = monthly_revenue - monthly_direct_cost
    if monthly_contribution <= 0:
        return {
            "status": "nonviable_nonpositive_contribution",
            "cac_basis": cac_basis,
            "cac_sar": money_text(cac),
            "monthly_contribution_per_acquired_customer_sar": money_text(monthly_contribution),
            "payback_months": None,
        }
    payback_months = cac / monthly_contribution
    return {
        "status": "available",
        "cac_basis": cac_basis,
        "cac_sar": money_text(cac),
        "monthly_contribution_per_acquired_customer_sar": money_text(monthly_contribution),
        "payback_months": ratio_text(payback_months),
    }


def compute_price_hypotheses(section: Mapping[str, Any]) -> list[dict[str, Any]]:
    """Calculate annual hypothesis invoices with Decimal; these are not actual prices."""
    annual_discount = empty_section(section, "annual_discount")
    discount = decimal_input(annual_discount.get("rate"), "price_hypotheses.annual_discount.rate")
    if discount is None:
        raise InputValidationError("price_hypotheses.annual_discount.rate is required.")
    if discount < 0 or discount >= 1:
        raise InputValidationError("price_hypotheses.annual_discount.rate must be at least 0 and below 1.")
    plans = section.get("plans")
    if not isinstance(plans, list) or not plans:
        raise InputValidationError("price_hypotheses.plans must be a non-empty list.")

    calculated: list[dict[str, Any]] = []
    for index, plan in enumerate(plans):
        if not is_mapping(plan):
            raise InputValidationError(f"price_hypotheses.plans[{index}] must be an object.")
        plan_code = plan.get("plan_code")
        display_name = plan.get("display_name")
        if not isinstance(plan_code, str) or not plan_code:
            raise InputValidationError(f"price_hypotheses.plans[{index}].plan_code is required.")
        if not isinstance(display_name, str) or not display_name:
            raise InputValidationError(f"price_hypotheses.plans[{index}].display_name is required.")
        monthly_price = decimal_input(
            plan.get("monthly_price_sar"), f"price_hypotheses.plans[{index}].monthly_price_sar"
        )
        if monthly_price is None or monthly_price < 0:
            raise InputValidationError(
                f"price_hypotheses.plans[{index}].monthly_price_sar must be non-negative."
            )
        annual_invoice = monthly_price * MONTHS_PER_YEAR * (Decimal("1") - discount)
        calculated.append(
            {
                "plan_code": plan_code,
                "display_name": display_name,
                "status": "unapproved_hypothesis",
                "monthly_price_sar": money_text(monthly_price),
                "annual_invoice_sar_before_applicable_vat": money_text(annual_invoice),
                "annual_discount_rate": ratio_text(discount),
            }
        )
    return calculated


def calculate(model: Mapping[str, Any]) -> dict[str, Any]:
    """Return all calculations or explicit unavailable/invalid states for one input snapshot."""
    if not is_mapping(model):
        raise InputValidationError("The root JSON value must be an object.")
    price_hypotheses = empty_section(model, "price_hypotheses")
    period_section = empty_section(model, "period_cac")
    cohort_section = empty_section(model, "cohort_cac")
    account_section = empty_section(model, "recurring_account_economics")
    payback_section = empty_section(model, "payback")

    price_results = compute_price_hypotheses(price_hypotheses)
    period_result, period_cac_value = compute_cac(period_section, "actual_acquisition_cost_sar")
    cohort_result, _ = compute_cac(cohort_section, "attributable_actual_acquisition_cost_sar")
    account_result = compute_account_economics(account_section)
    payback_result = compute_payback(payback_section, period_cac_value)

    return {
        "calculation_status": "completed_with_fail_closed_metric_statuses",
        "currency": model.get("currency", "SAR"),
        "amount_basis": "actual economics require supplied reconciled values; price output is hypothesis before applicable VAT",
        "price_hypothesis_annual_invoice_math": price_results,
        "period_cac": period_result,
        "cohort_cac": cohort_result,
        "recurring_account_economics": account_result,
        "payback": payback_result,
        "ltv": {
            "status": "not_calculated",
            "reason": "No supported churn, retention, cost history, or approved LTV definition was supplied."
        },
        "planning_budget_handling": {
            "status": "excluded_from_actual_economics",
            "reason": "Owner planning metadata is not actual cost and is never used as a CAC numerator."
        },
    }


def task_paths() -> Tuple[Path, Path]:
    """Derive the only input directories allowed for this self-contained Task 08 tool."""
    output_dir = Path(__file__).resolve().parent
    try:
        project_root = output_dir.parents[1]
    except IndexError as error:
        raise InputValidationError("Could not derive project root from Task 08 output path.") from error
    work_dir = project_root / ".work" / output_dir.name
    return output_dir, work_dir


def path_is_within(candidate: Path, root: Path) -> bool:
    try:
        candidate.relative_to(root)
        return True
    except ValueError:
        return False


def load_explicit_input(input_value: str) -> Mapping[str, Any]:
    """Read one explicit Task 08 JSON file, refusing paths outside Task 08 directories."""
    requested_path = Path(input_value).expanduser().resolve()
    output_dir, work_dir = task_paths()
    if not path_is_within(requested_path, output_dir) and not path_is_within(requested_path, work_dir):
        raise InputValidationError(
            "Input must be located inside this Task 08 output or work directory."
        )
    if not requested_path.is_file():
        raise InputValidationError("Input JSON file does not exist.")
    try:
        with requested_path.open("r", encoding="utf-8") as input_file:
            parsed = json.load(input_file)
    except (OSError, json.JSONDecodeError) as error:
        raise InputValidationError(f"Could not read input JSON: {error}") from error
    if not is_mapping(parsed):
        raise InputValidationError("The input JSON root must be an object.")
    return parsed


class EconomicsCalculatorTests(unittest.TestCase):
    """Unit-test constants below are non-operating test cases, never business data."""

    @staticmethod
    def base_model() -> dict[str, Any]:
        return {
            "currency": "SAR",
            "price_hypotheses": {
                "annual_discount": {"rate": "0.10"},
                "plans": [
                    {"plan_code": "essentials", "display_name": "Essentials", "monthly_price_sar": "499"},
                    {"plan_code": "professional", "display_name": "Professional", "monthly_price_sar": "999"},
                    {"plan_code": "network", "display_name": "Network", "monthly_price_sar": "2499"},
                ],
            },
            "period_cac": {
                "actual_acquisition_cost_sar": None,
                "new_paid_customers": None,
            },
            "cohort_cac": {
                "attributable_actual_acquisition_cost_sar": None,
                "new_paid_customers": None,
            },
            "recurring_account_economics": {
                "actual_recurring_revenue_sar": None,
                "actual_direct_cost_to_serve_sar": None,
                "active_paid_accounts": None,
            },
            "payback": {
                "cac_sar": None,
                "monthly_recurring_revenue_per_acquired_customer_sar": None,
                "monthly_direct_cost_to_serve_per_acquired_customer_sar": None,
            },
        }

    def test_missing_inputs_are_unavailable_not_zero(self) -> None:
        result = calculate(self.base_model())
        self.assertEqual(result["period_cac"]["status"], "unavailable_missing_inputs")
        self.assertEqual(result["cohort_cac"]["status"], "unavailable_missing_inputs")
        self.assertEqual(result["recurring_account_economics"]["status"], "unavailable_missing_inputs")
        self.assertEqual(result["payback"]["status"], "unavailable_missing_inputs")
        self.assertNotIn("cac_sar", result["period_cac"])

    def test_nonpositive_contribution_is_nonviable_not_negative_payback(self) -> None:
        model = self.base_model()
        model["period_cac"] = {
            "actual_acquisition_cost_sar": "240",
            "new_paid_customers": "2",
        }
        model["recurring_account_economics"] = {
            "actual_recurring_revenue_sar": "50",
            "actual_direct_cost_to_serve_sar": "50",
            "active_paid_accounts": "1",
        }
        model["payback"] = {
            "cac_sar": None,
            "monthly_recurring_revenue_per_acquired_customer_sar": "50",
            "monthly_direct_cost_to_serve_per_acquired_customer_sar": "50",
        }
        result = calculate(model)
        self.assertEqual(result["period_cac"]["status"], "available")
        self.assertEqual(result["recurring_account_economics"]["status"], "nonviable_nonpositive_contribution")
        self.assertEqual(result["payback"]["status"], "nonviable_nonpositive_contribution")
        self.assertIsNone(result["payback"]["payback_months"])

    def test_zero_acquired_customers_is_unavailable_not_zero_cac(self) -> None:
        model = self.base_model()
        model["period_cac"] = {
            "actual_acquisition_cost_sar": "100",
            "new_paid_customers": "0",
        }
        result = calculate(model)
        self.assertEqual(result["period_cac"]["status"], "unavailable_zero_acquired_customers")
        self.assertNotIn("cac_sar", result["period_cac"])

    def test_proposed_annual_price_arithmetic(self) -> None:
        result = calculate(self.base_model())
        annual_by_plan = {
            item["plan_code"]: item["annual_invoice_sar_before_applicable_vat"]
            for item in result["price_hypothesis_annual_invoice_math"]
        }
        self.assertEqual(annual_by_plan["essentials"], "5389.20")
        self.assertEqual(annual_by_plan["professional"], "10789.20")
        self.assertEqual(annual_by_plan["network"], "26989.20")


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Calculate Task 08 economics from explicit, contained JSON input."
    )
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--input", help="Explicit JSON input in this Task 08 output/work directory.")
    action.add_argument("--run-checks", action="store_true", help="Run embedded non-operating unit checks.")
    arguments = parser.parse_args(argv)

    if arguments.run_checks:
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(EconomicsCalculatorTests)
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        return 0 if result.wasSuccessful() else 1

    try:
        model = load_explicit_input(arguments.input)
        result = calculate(model)
    except InputValidationError as error:
        print(json.dumps({"calculation_status": "input_error", "error": str(error)}), file=sys.stderr)
        return 2
    json.dump(result, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
