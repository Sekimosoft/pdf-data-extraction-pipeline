from app.extraction.invoice_parser import parse_invoice_text
from app.validation.rules import validate_extraction


def test_item_and_tax_checks():
    text = """INVOICE
Invoice No: A-10
Issue Date: 2026-01-01
Due Date: 2026-02-01
Vendor: Fiction
Customer: Example
Currency: USD
Design work | 1.5 | 100.00 | 150.00
Setup 2 25 50
Subtotal: 200.00
Tax Rate: 10%
Tax: 20.00
Total: 220.00"""
    data = parse_invoice_text(text)
    doc, issues = validate_extraction(data, "en")
    assert not issues
    assert doc.items[0].description == "Design work"
    assert doc.taxRate == 10
    assert doc.invoiceNumber == "A-10"
    data["items"][0]["amount"] = 100
    data["taxRate"] = 5
    _, issues = validate_extraction(data, "en")
    assert {"items.0", "tax", "subtotal"} <= {i.field for i in issues}
