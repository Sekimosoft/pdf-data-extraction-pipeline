import re
from typing import Any

FIELD_PATTERN_GROUPS: dict[str, list[str]] = {
    "documentType": [
        r"Document Type:\s*(.+)",
        r"書類種別[:：]\s*(.+)",
    ],
    "invoiceNumber": [
        r"Invoice\s*(?:No\.?|#|ID)\s*:?\s*([^\s]+)",
        r"Invoice Number:\s*(.+)",
        r"請求書番号[:：]\s*(.+)",
    ],
    "issueDate": [
        r"Invoice Date:\s*(\d{4}-\d{2}-\d{2})",
        r"Issue Date:\s*(\d{4}-\d{2}-\d{2})",
        r"発行日[:：]\s*(\d{4}-\d{2}-\d{2})",
    ],
    "dueDate": [
        r"Due Date:\s*(\d{4}-\d{2}-\d{2})",
        r"支払期限[:：]\s*(\d{4}-\d{2}-\d{2})",
    ],
    "vendorName": [
        r"(?:Supplier|From):\s*(.+)",
        r"Vendor:\s*(.+)",
        r"発行元[:：]\s*(.+)",
    ],
    "customerName": [
        r"Bill To:\s*(.+)",
        r"Customer:\s*(.+)",
        r"請求先[:：]\s*(.+)",
    ],
    "subtotal": [
        r"(?im)^\s*sub\s*total\s*:?\s*[$€£¥]?\s*(-?[\d,]+\.?\d*)",
        r"Subtotal:\s*([\d,]+\.?\d*)",
        r"小計[:：]\s*([\d,]+\.?\d*)",
    ],
    "tax": [
        r"(?im)^\s*(?:sales tax|tax|vat|gst)(?:\s*\(?[\d.]+%\)?)?\s*:?\s*[$€£¥]?\s*(-?[\d,]+\.?\d*)\s*$",
        r"Tax:\s*([\d,]+\.?\d*)",
        r"消費税[:：]\s*([\d,]+\.?\d*)",
    ],
    "total": [
        r"(?im)^\s*(?:grand\s+)?total\s*:?\s*[$€£¥]?\s*(-?[\d,]+\.?\d*)",
        r"(?<!Sub)Total:\s*([\d,]+\.?\d*)",
        r"合計[:：]\s*([\d,]+\.?\d*)",
    ],
    "currency": [
        r"Currency:\s*([A-Z]{3})",
        r"通貨[:：]\s*([A-Z]{3})",
    ],
}


def _parse_amount(raw: str) -> float:
    return float(raw.replace(",", ""))


def is_invoice_candidate(text: str) -> bool:
    """Detect V1 demo invoice templates — not arbitrary mentions of 'invoice' in prose."""
    if re.search(r"(?im)^invoice\s*(?:no\.?|#|id|number)\s*[:#]?\s*\S+", text):
        return True
    if "請求書" in text:
        return True
    if re.search(r"(?m)^\s*INVOICE\s*$", text, re.IGNORECASE):
        return True
    if re.search(r"Document\s+Type:\s*invoice\b", text, re.IGNORECASE):
        return True
    return False


def parse_invoice_text(text: str) -> dict[str, Any]:
    """Rule-based parser for labeled text invoices."""
    if not is_invoice_candidate(text):
        return {"documentType": None}

    result: dict[str, Any] = {}
    for field, patterns in FIELD_PATTERN_GROUPS.items():
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE if field != "total" else 0)
            if not match:
                continue
            value = match.group(1).strip()
            if field in {"subtotal", "tax", "total"}:
                try:
                    result[field] = _parse_amount(value)
                except ValueError:
                    continue
            else:
                result[field] = value
            break

    if result.get("documentType") is None:
        result["documentType"] = "invoice"

    result["sourceText"] = text[:12000]
    rate = re.search(r"(?i)\b(?:tax|vat|gst)(?: rate)?\s*:?\s*\(?(\d+(?:\.\d+)?)%", text)
    if rate:
        result["taxRate"] = float(rate[1])
    result["items"] = []
    # One row per line, with space or pipe column separators.
    money = r"[$€£¥]?(-?\d[\d,]*(?:\.\d{1,2})?)"
    row = re.compile(r"(.+?)\s+(\d+(?:\.\d+)?)\s+" + money + r"\s+" + money)
    for line in text.splitlines():
        item = row.fullmatch(line.replace("|", " ").strip())
        if item:
            result["items"].append(dict(description=item[1].strip(), quantity=float(item[2]),
                                        unitPrice=_parse_amount(item[3]), amount=_parse_amount(item[4])))
    return result
