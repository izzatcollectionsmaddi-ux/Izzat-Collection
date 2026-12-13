import type { OwnerCustomerRow } from "@/types/database";
import { formatIstDateTime } from "./time";

const FORMULA_INJECTION_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  if (FORMULA_INJECTION_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCustomersCsv(rows: OwnerCustomerRow[]): string {
  const headers = [
    "Name",
    "Email",
    "Phone",
    "Stamps",
    "Total Rewards Earned",
    "Last Visit (IST)",
    "Push Opted In",
    "Email Opted In",
    "Joined At (IST)",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) =>
      [
        row.name,
        row.email,
        row.phone,
        row.stamp_count,
        row.completed_count,
        row.last_stamp_at ? formatIstDateTime(row.last_stamp_at, "en") : "Never",
        row.push_enabled ? "Yes" : "No",
        row.email_enabled ? "Yes" : "No",
        formatIstDateTime(row.created_at, "en"),
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  // UTF-8 BOM ensures Excel opens Telugu / Unicode names cleanly.
  return `\uFEFF${lines.join("\r\n")}`;
}
