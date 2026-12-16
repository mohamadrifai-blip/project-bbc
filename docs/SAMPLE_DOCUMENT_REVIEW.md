# Sample Document Review (Milestone 0, task 0.4–0.5)

| | |
|---|---|
| Date | 15 Dec 2026 |
| Samples reviewed | 5 real documents supplied by the business owner: an external PO, a vendor proforma invoice, a SWIFT MT103 payment confirmation, a draft AWB instruction sheet, and an issued air waybill |
| Handling | The samples stay where they are on the owner's machine. They are **not** copied into this repository. This document records field structure only, with no amounts, account numbers or personal data. |
| Not supplied | Signed quotation, standard vendor invoice, down-payment invoice, delivery note, license certificate. Validate those fields when examples are available. |

## 1. Findings

| # | Document | What it shows | Effect on the design |
|---|---|---|---|
| S-1 | All | **Several buying companies appear.** The PO is issued by an Indonesian PT. The proforma and the MT103 name a Singapore Pte Ltd as buyer and payer. The air waybill shipper is a UK company in the same group. The AWB consignees are other Indonesian PTs. | **Not in the PRD.** The system needs to know *which company* buys, pays and imports. See Q-10. |
| S-2 | PO | The PO number is a free-text external format (`XXX/YYY/DD/MM/YYYY/NNN`) | Confirms D-32: entered by hand, unique |
| S-3 | PO, proforma | Incoterms appear (FOB on the PO, EXW on the proforma) | Added `incoterm` and `incoterm_place` to quotations, PRs and POs |
| S-4 | PO | Lines carry an item code, description, quantity, unit price, **discount as a percentage**, tax flag and amount. Freight is a separate PO line ("Air Freight Charge"). Header: subtotal, discount, estimated freight, total, amount in words. | Fits the schema. The line form accepts a discount percentage and stores the amount. Freight lines are `non_stock` lines. The header `shipping_amount` stays for freight not itemized. |
| S-5 | PO | Paper signatures: Prepared By, Acknowledged By, Approved By | The paper PO carries its own approval. See Q-13. |
| S-6 | PO | The PO "Description" holds the project code | Confirms one project per PO (D-08). The project code should appear on POs. |
| S-7 | Proforma | Payment "T/T in advance", ETD counted from payment. The vendor's bank details (beneficiary, bank, account, SWIFT) are printed on it. Vendor references: customer number, sales-contract number. | Full prepayment is a `down_payment` invoice for 100%; the later commercial invoice deducts it, so its payable amount is 0. Vendor bank details are real operational data, which supports storing them (Q-5). Added `vendor_sales_reference`. |
| S-8 | MT103 | The payment has a bank reference, value date, currency and amount, the paying company and account, the beneficiary bank, remittance text quoting the vendor's order number, and a charge option (`OUR`). | Added `payment_reference` (bank/SWIFT ref), `remittance_info`, `charge_bearer`. The paying company relates to S-1. |
| S-9 | Draft AWB | Instructions sent to the forwarder: shipper, consignee (with tax ID), notify party (the end client), HS code, goods description, the **client contract number and date**, target ship date, forwarder name | Added the client contract to `projects`. Added shipper, consignee, notify party, HS code, goods description and target ship date to `shipments`. |
| S-10 | AWB | AWB number, issuing agent, departure and arrival airports, flight, pieces, gross and chargeable weight, dimensions, freight prepaid, other charges in **SGD**, executed date | Added transport mode, carrier, flight, ports, freight terms, pieces, weights and dimensions to `shipments`. SGD is a working currency besides USD and IDR. |
| S-11 | Proforma, AWB | Goods move vendor → Singapore → Jakarta (the proforma ships "from Taiwan to Singapore" under EXW; the AWB flies Singapore → CGK) | A purchase can need **two shipment legs**. See Q-12. |

## 2. Schema changes applied

All are in `DATABASE_SCHEMA.md` and none needed a business decision:

- `projects`: `client_contract_number`, `client_contract_date`
- `quotations`: `incoterm`, `incoterm_place`, `vendor_sales_reference`
- `purchase_requests`: `payment_terms`, `incoterm`, `incoterm_place` (part of the approval snapshot)
- `purchase_orders`: `payment_terms`, `incoterm`, `incoterm_place`, `ship_via`, `ship_to`, `notes`
- `payments`: `remittance_info`, `charge_bearer`
- `shipments`: transport mode, carrier, flight or vessel, ports, freight terms, pieces, weights, dimensions, HS code, goods description, shipper, consignee, notify party, target ship date

## 3. Questions raised and their answers

| Question | Answer and design | Default |
|---|---|---|
| Q-10 Buying companies | **Answered yes (15 Dec 2026):** `companies` table; company on PRs, POs, invoices; paying company on payments | — |
| Q-11 Consignee / importer | **Answered:** consignee follows the draft AWB data, kept as free text on the shipment | — |
| Q-12 Singapore hub | **Answered:** transit only; legs linked by `previous_shipment_id`; receiving only in Indonesia | — |
| Q-13 Paper PO approval | **Answered:** the paper signature is the approval; Procurement records it with the scan (`record_signed_po`) | — |
