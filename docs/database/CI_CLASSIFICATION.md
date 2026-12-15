# Enegry Monitor — CMDB Classification Structure

## 1. Mandatory 11-Digit CI Identification Standard (Foundation v0.3)

Every individually managed Configuration Item (`configuration_items` — both **IT Equipment** and **Operational Assets** across all 6 business pillars) is assigned a permanent, opaque 11-digit decimal reference:

- **Column:** `ci_reference VARCHAR(11) NOT NULL` (preserves leading zeros)
- **Sequence:** `CREATE SEQUENCE ci_reference_seq START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999999 NO CYCLE CACHE 1;`
- **Default:** `lpad(nextval('ci_reference_seq')::text, 11, '0')`
- **Format Check:** `CHECK (ci_reference ~ '^[0-9]{11}$')`
- **Uniqueness:** `UNIQUE (ci_reference)`
- **Non-Reuse:** `configuration_items` uses soft-delete (`deleted_at`); references are never recycled.
- **External Identifiers Separated:** `external_id`, `supplier_code`, `serial_number`, and `legacy_reference` are stored in dedicated columns and never replace `ci_reference`.
- **Separation from Bulk Inventory:** Bulk stock and consumables are managed exclusively in `inventory_catalog_items` (`tracking_mode IN ('BULK', 'CONSUMABLE')`) and `stock_batches`, never as individual CIs.
- **Example:** `00000000001`, `00000000002`, ...

---

## 2. Classification Hierarchy

```text
Asset Category (asset_categories)
  └── Asset Subcategory (asset_subcategories)
        └── CI Class (ci_classes)  [linked to default Business Pillar + attribute schema]
              └── Configuration Item (configuration_items)
                    └── Typed / Configurable Attributes (ci_attributes)
```

---

## 3. Initial Seeded Categories & Subcategories (Bilingual EN / FR)

| Category Code | English | French | Initial Subcategories / Classes |
| :--- | :--- | :--- | :--- |
| `IT_EQUIPMENT` | IT Equipment | Équipement Informatique | Computers, Laptops, Screens, Keyboards, Mouse, Laptop Bags, Mobile Phones, SIM Cards, Accessories |
| `TELECOM` | Telecom | Télécommunications | Routers, Switches, Cabinets, Optical Fibre Equipment, Connectors, ONT / OLT |
| `BTS` | BTS | Réseaux BTS | Antennas, Radio Equipment, Transmission Equipment, BTS Infrastructure |
| `ELECTRICAL` | Electrical | Électrique | Transformers, Distribution Panels, Circuit Breakers, Meters, Electrical Accessories |
| `CIVIL_ENGINEERING` | Civil Engineering | Génie Civil | Ducts, Poles, Infrastructure Structures, Civil Work Assets |
| `SECURITY` | Security | Sécurité | CCTV Cameras, NVR / DVR, Alarms, Access Control Devices |
| `IRVE` | IRVE | IRVE | EV Charging Stations, Charging Connectors, Charging Controllers |
| `TOOLS_INSTRUMENTS` | Tools and Instruments | Outils et Instruments | OTDR, Fibre Splicers, Multimeters, Testing Equipment |
