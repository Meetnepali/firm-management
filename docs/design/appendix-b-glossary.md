# Appendix B · Glossary

| Term | Meaning |
|---|---|
| **Voucher** | Any accounting or inventory document (payment, receipt, invoice, journal, order…) |
| **Dr / Cr** | Debit / Credit. In double entry, every voucher's total debits equal its total credits. |
| **Book** | The cash or bank account a cash or bank voucher is recorded in |
| **Ledger** | The account‑wise list of postings with a running balance |
| **Day book** | All vouchers of a day |
| **Sundry Debtors / Creditors** | Customers / suppliers (receivables / payables) |
| **Bill‑wise** | Tracking outstanding per invoice rather than only per party |
| **Outstanding** | Unpaid receivables or payables, usually with ageing |
| **PDC** | Post‑dated cheque |
| **RCM** | Reverse Charge Mechanism: the recipient pays GST instead of the supplier |
| **GSTIN** | 15‑character GST identification number (2‑digit state code + PAN + entity + Z + checksum) |
| **Place of supply** | The state where a supply is deemed to occur. Same as the supplier's state → CGST+SGST; different → IGST. |
| **IGST / CGST / SGST / UTGST** | Integrated / Central / State / Union Territory GST |
| **HSN / SAC** | Harmonised System code for goods / Services Accounting Code |
| **UQC** | Unique Quantity Code used in GST returns (KGS, NOS, BAG…) |
| **GSTR‑1 / GSTR‑3B / GSTR‑2B** | Outward supplies return / summary return with tax payment / auto‑drafted inward ITC statement |
| **E‑Way Bill (EWB)** | Electronic permit for moving goods worth > ₹50,000, generated on the NIC portal |
| **e‑Invoice / IRN** | Invoice Reference Number from the Invoice Registration Portal. Mandatory above the turnover threshold. |
| **GSP** | GST Suvidha Provider: a licensed intermediary for GST/EWB/e‑Invoice APIs |
| **TDS / TCS** | Tax Deducted / Collected at Source (sections such as 194C, 194J, 194Q, 206C) |
| **FY** | Indian financial year, 1 April – 31 March |
| **BOM** | Bill of Materials: inputs required per unit of output |
| **Landed cost** | Full cost per unit, including materials, overheads and freight, less credits |
| **Weighted average cost** | Stock valuation where the unit cost is the running average of receipts |
| **DPDP Act** | India's Digital Personal Data Protection Act, 2023 |
| **RLS** | PostgreSQL Row‑Level Security |
| **Outbox** | A table where events are written in the same transaction as the data change, then published |
| **CQRS** | Command Query Responsibility Segregation: separate write and read models |
| **Projection** | A derived, rebuildable read model (e.g. daily balances) |
| **Cell** | An independent stack (DB cluster + services) serving a subset of tenants |
| **CDC** | Change Data Capture: streaming DB changes (e.g. Debezium) |
| **Semantic layer** | Code‑defined datasets, dimensions and measures used to generate safe analytics queries |
| **UUIDv7** | Time‑ordered UUID, good for B‑tree indexes and client‑side generation |
