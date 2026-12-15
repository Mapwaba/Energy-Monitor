import 'dotenv/config';
import { eq } from 'drizzle-orm';
import {
  createDb,
  organisations,
  businessPillars,
  assetCategories,
  assetSubcategories,
  ciClasses,
} from './index.js';

export const SIX_BUSINESS_PILLARS = [
  {
    code: 'FIBRE_OPTICS',
    nameEn: 'Fibre Optics',
    nameFr: 'Fibre Optique',
    descriptionEn: 'Optical fibre deployment, splicing, testing, and maintenance.',
    descriptionFr: 'Déploiement, raccordement, test et maintenance fibre optique.',
  },
  {
    code: 'BTS_NETWORKS',
    nameEn: 'BTS Networks',
    nameFr: 'Réseaux BTS',
    descriptionEn: 'Base Transceiver Station antennas, radio, and transmission infrastructure.',
    descriptionFr: 'Antennes BTS, équipements radio et infrastructures de transmission.',
  },
  {
    code: 'ELECTRICITY_HV_LV',
    nameEn: 'Electricity — High and Low Voltage',
    nameFr: 'Électricité — Haute et Basse Tension',
    descriptionEn: 'High and low voltage electrical distribution, transformers, and switchgear.',
    descriptionFr: 'Distribution électrique haute et basse tension, transformateurs et tableaux.',
  },
  {
    code: 'CIVIL_ENGINEERING',
    nameEn: 'Civil Engineering',
    nameFr: 'Génie Civil',
    descriptionEn: 'Ducts, poles, trenching, and structural infrastructure works.',
    descriptionFr: 'Fourreaux, poteaux, tranchées et ouvrages de génie civil.',
  },
  {
    code: 'SECURITY_SYSTEMS',
    nameEn: 'Security Systems — CCTV, Alarms and Access Control',
    nameFr: "Systèmes de Sécurité — Vidéosurveillance, Alarmes et Contrôle d'Accès",
    descriptionEn: 'CCTV cameras, NVR/DVR, intrusion alarms, and access control.',
    descriptionFr: "Caméras CCTV, NVR/DVR, alarmes anti-intrusion et contrôle d'accès.",
  },
  {
    code: 'IRVE',
    nameEn: 'IRVE — Electric Vehicle Charging Infrastructure',
    nameFr: 'IRVE — Infrastructure de Recharge de Véhicules Électriques',
    descriptionEn: 'EV charging stations, connectors, and charging controllers.',
    descriptionFr: 'Bornes de recharge VE, connecteurs et contrôleurs de charge.',
  },
] as const;

export const INITIAL_CI_TAXONOMY = [
  {
    code: 'IT_EQUIPMENT',
    assetDomain: 'IT_EQUIPMENT' as const,
    nameEn: 'IT Equipment',
    nameFr: 'Équipement Informatique',
    defaultPillar: 'FIBRE_OPTICS',
    subcategories: [
      { code: 'COMPUTERS', nameEn: 'Computers', nameFr: 'Ordinateurs' },
      { code: 'LAPTOPS', nameEn: 'Laptops', nameFr: 'Ordinateurs Portables' },
      { code: 'SCREENS', nameEn: 'Screens', nameFr: 'Écrans' },
      { code: 'KEYBOARDS', nameEn: 'Keyboards', nameFr: 'Claviers' },
      { code: 'MOUSE', nameEn: 'Mouse', nameFr: 'Souris' },
      { code: 'LAPTOP_BAGS', nameEn: 'Laptop Bags', nameFr: 'Sacoches PC' },
      { code: 'MOBILE_PHONES', nameEn: 'Mobile Phones', nameFr: 'Téléphones Mobiles' },
      { code: 'SIM_CARDS', nameEn: 'SIM Cards', nameFr: 'Cartes SIM' },
      { code: 'IT_ACCESSORIES', nameEn: 'Accessories', nameFr: 'Accessoires' },
    ],
  },
  {
    code: 'TELECOM',
    nameEn: 'Telecom',
    nameFr: 'Télécommunications',
    defaultPillar: 'FIBRE_OPTICS',
    subcategories: [
      { code: 'ROUTERS', nameEn: 'Routers', nameFr: 'Routeurs' },
      { code: 'SWITCHES', nameEn: 'Switches', nameFr: 'Commutateurs (Switches)' },
      { code: 'CABINETS', nameEn: 'Cabinets', nameFr: 'Baies et Armoires' },
      { code: 'OPTICAL_FIBRE_EQ', nameEn: 'Optical Fibre Equipment', nameFr: 'Équipements Fibre Optique' },
      { code: 'CONNECTORS', nameEn: 'Connectors', nameFr: 'Connecteurs' },
      { code: 'ONT_OLT', nameEn: 'ONT / OLT', nameFr: 'ONT / OLT' },
    ],
  },
  {
    code: 'BTS',
    nameEn: 'BTS',
    nameFr: 'Réseaux BTS',
    defaultPillar: 'BTS_NETWORKS',
    subcategories: [
      { code: 'ANTENNAS', nameEn: 'Antennas', nameFr: 'Antennes' },
      { code: 'RADIO_EQUIPMENT', nameEn: 'Radio Equipment', nameFr: 'Équipements Radio' },
      { code: 'TRANSMISSION_EQ', nameEn: 'Transmission Equipment', nameFr: 'Équipements de Transmission' },
      { code: 'BTS_INFRASTRUCTURE', nameEn: 'BTS Infrastructure', nameFr: 'Infrastructure BTS' },
    ],
  },
  {
    code: 'ELECTRICAL',
    nameEn: 'Electrical',
    nameFr: 'Électrique',
    defaultPillar: 'ELECTRICITY_HV_LV',
    subcategories: [
      { code: 'TRANSFORMERS', nameEn: 'Transformers', nameFr: 'Transformateurs' },
      { code: 'DISTRIBUTION_PANELS', nameEn: 'Distribution Panels', nameFr: 'Tableaux de Distribution' },
      { code: 'CIRCUIT_BREAKERS', nameEn: 'Circuit Breakers', nameFr: 'Disjoncteurs' },
      { code: 'METERS', nameEn: 'Meters', nameFr: 'Compteurs' },
      { code: 'ELECTRICAL_ACCESSORIES', nameEn: 'Electrical Accessories', nameFr: 'Accessoires Électriques' },
    ],
  },
  {
    code: 'CIVIL_ENGINEERING',
    nameEn: 'Civil Engineering',
    nameFr: 'Génie Civil',
    defaultPillar: 'CIVIL_ENGINEERING',
    subcategories: [
      { code: 'DUCTS', nameEn: 'Ducts', nameFr: 'Fourreaux et Conduits' },
      { code: 'POLES', nameEn: 'Poles', nameFr: 'Poteaux' },
      { code: 'INFRA_STRUCTURES', nameEn: 'Infrastructure Structures', nameFr: "Structures d'Infrastructure" },
      { code: 'CIVIL_WORK_ASSETS', nameEn: 'Civil Work Assets', nameFr: 'Actifs de Génie Civil' },
    ],
  },
  {
    code: 'SECURITY',
    nameEn: 'Security',
    nameFr: 'Sécurité',
    defaultPillar: 'SECURITY_SYSTEMS',
    subcategories: [
      { code: 'CCTV_CAMERAS', nameEn: 'CCTV Cameras', nameFr: 'Caméras CCTV' },
      { code: 'NVR_DVR', nameEn: 'NVR / DVR', nameFr: 'Enregistreurs NVR / DVR' },
      { code: 'ALARMS', nameEn: 'Alarms', nameFr: 'Alarmes' },
      { code: 'ACCESS_CONTROL', nameEn: 'Access Control Devices', nameFr: "Dispositifs de Contrôle d'Accès" },
    ],
  },
  {
    code: 'IRVE',
    nameEn: 'IRVE',
    nameFr: 'IRVE',
    defaultPillar: 'IRVE',
    subcategories: [
      { code: 'EV_CHARGING_STATIONS', nameEn: 'EV Charging Stations', nameFr: 'Bornes de Recharge VE' },
      { code: 'CHARGING_CONNECTORS', nameEn: 'Charging Connectors', nameFr: 'Connecteurs de Charge' },
      { code: 'CHARGING_CONTROLLERS', nameEn: 'Charging Controllers', nameFr: 'Contrôleurs de Charge' },
    ],
  },
  {
    code: 'TOOLS_INSTRUMENTS',
    nameEn: 'Tools and Instruments',
    nameFr: 'Outils et Instruments',
    defaultPillar: 'FIBRE_OPTICS',
    subcategories: [
      { code: 'OTDR', nameEn: 'OTDR', nameFr: 'Réflectomètres OTDR' },
      { code: 'FIBRE_SPLICERS', nameEn: 'Fibre Splicers', nameFr: 'Soudeuses Fibre Optique' },
      { code: 'MULTIMETERS', nameEn: 'Multimeters', nameFr: 'Multimètres' },
      { code: 'TESTING_EQUIPMENT', nameEn: 'Testing Equipment', nameFr: 'Équipements de Test' },
    ],
  },
] as const;

async function seed() {
  const { db, pool } = createDb();
  try {
    await db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organisations)
        .values({
          code: 'KINGTECH_ENERGIE',
          name: 'KingTech Energie SARL',
          legalName: 'KingTech Energie SARL',
          defaultLocale: 'fr',
        })
        .onConflictDoNothing({ target: organisations.code })
        .returning();

      const resolvedOrg =
        org ??
        (await tx
          .select()
          .from(organisations)
          .where(eq(organisations.code, 'KINGTECH_ENERGIE'))
          .then((r) => r[0]));

      const pillarMap = new Map<string, string>();
      for (const pillar of SIX_BUSINESS_PILLARS) {
        const [inserted] = await tx
          .insert(businessPillars)
          .values({
            organisationId: resolvedOrg.id,
            ...pillar,
          })
          .onConflictDoNothing()
          .returning();

        const resolvedPillar =
          inserted ??
          (await tx
            .select()
            .from(businessPillars)
            .where(eq(businessPillars.code, pillar.code))
            .then((r) => r[0]));
        pillarMap.set(pillar.code, resolvedPillar.id);
      }

      for (const cat of INITIAL_CI_TAXONOMY) {
        const [insertedCat] = await tx
          .insert(assetCategories)
          .values({
            organisationId: resolvedOrg.id,
            code: cat.code,
            assetDomain: 'assetDomain' in cat ? cat.assetDomain : 'OPERATIONAL_ASSET',
            nameEn: cat.nameEn,
            nameFr: cat.nameFr,
          })
          .onConflictDoNothing()
          .returning();

        const resolvedCat =
          insertedCat ??
          (await tx
            .select()
            .from(assetCategories)
            .where(eq(assetCategories.code, cat.code))
            .then((r) => r[0]));

        const defaultPillarId = pillarMap.get(cat.defaultPillar);

        for (const sub of cat.subcategories) {
          const [insertedSub] = await tx
            .insert(assetSubcategories)
            .values({
              organisationId: resolvedOrg.id,
              categoryId: resolvedCat.id,
              code: sub.code,
              nameEn: sub.nameEn,
              nameFr: sub.nameFr,
            })
            .onConflictDoNothing()
            .returning();

          const resolvedSub =
            insertedSub ??
            (await tx
              .select()
              .from(assetSubcategories)
              .where(eq(assetSubcategories.code, sub.code))
              .then((r) => r[0]));

          await tx
            .insert(ciClasses)
            .values({
              organisationId: resolvedOrg.id,
              subcategoryId: resolvedSub.id,
              defaultBusinessPillarId: defaultPillarId,
              code: `CLS_${sub.code}`,
              nameEn: sub.nameEn,
              nameFr: sub.nameFr,
            })
            .onConflictDoNothing();
        }
      }
    });

    console.log('Seed completed: KingTech Energie SARL, 6 business pillars, and initial CMDB taxonomy.');
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
