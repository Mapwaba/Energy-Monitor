import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { SIX_BUSINESS_PILLARS, INITIAL_CI_TAXONOMY } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../../../docs/templates');
const outFile = path.join(outDir, 'Enegry_Monitor_Asset_Import_Template.xlsx');

async function generateTemplate() {
  fs.mkdirSync(outDir, { recursive: true });
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Enegry Monitor — KingTech Energie SARL';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Assets_Import');
  sheet.columns = [
    { header: 'name *', key: 'name', width: 30 },
    { header: 'asset_domain * (IT_EQUIPMENT|OPERATIONAL_ASSET)', key: 'asset_domain', width: 42 },
    { header: 'category_code *', key: 'category_code', width: 22 },
    { header: 'subcategory_code *', key: 'subcategory_code', width: 24 },
    { header: 'ci_class_code *', key: 'ci_class_code', width: 26 },
    { header: 'business_pillar_code *', key: 'business_pillar_code', width: 24 },
    { header: 'external_id', key: 'external_id', width: 22 },
    { header: 'supplier_code', key: 'supplier_code', width: 22 },
    { header: 'serial_number', key: 'serial_number', width: 22 },
    { header: 'legacy_reference', key: 'legacy_reference', width: 22 },
    { header: 'manufacturer', key: 'manufacturer', width: 20 },
    { header: 'model', key: 'model', width: 20 },
    { header: 'status', key: 'status', width: 18 },
    { header: 'lifecycle_stage', key: 'lifecycle_stage', width: 18 },
    { header: 'site_code', key: 'site_code', width: 18 },
    { header: 'purchase_date (YYYY-MM-DD)', key: 'purchase_date', width: 24 },
    { header: 'warranty_expiry_date (YYYY-MM-DD)', key: 'warranty_expiry_date', width: 28 },
    { header: 'attributes_json', key: 'attributes_json', width: 32 },
  ];
  sheet.getRow(1).font = { bold: true };

  const refSheet = workbook.addWorksheet('Reference_Codes');
  refSheet.addRow(['TYPE', 'CODE', 'NAME_EN', 'NAME_FR']);
  refSheet.getRow(1).font = { bold: true };
  for (const p of SIX_BUSINESS_PILLARS) {
    refSheet.addRow(['BUSINESS_PILLAR', p.code, p.nameEn, p.nameFr]);
  }
  for (const c of INITIAL_CI_TAXONOMY) {
    refSheet.addRow(['CATEGORY', c.code, c.nameEn, c.nameFr]);
    for (const s of c.subcategories) {
      refSheet.addRow(['SUBCATEGORY', s.code, s.nameEn, s.nameFr]);
      refSheet.addRow(['CI_CLASS', `CLS_${s.code}`, s.nameEn, s.nameFr]);
    }
  }

  await workbook.xlsx.writeFile(outFile);
  console.log(`Excel import template generated at: ${outFile}`);
}

generateTemplate().catch((err) => {
  console.error('Template generation failed:', err);
  process.exit(1);
});
