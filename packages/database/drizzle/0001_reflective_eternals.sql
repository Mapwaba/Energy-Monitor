ALTER SEQUENCE "public"."ci_reference_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 99999999999 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "ci_business_pillars" (
	"ci_id" uuid NOT NULL,
	"business_pillar_id" uuid NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ci_business_pillars_ci_id_business_pillar_id_pk" PRIMARY KEY("ci_id","business_pillar_id")
);
--> statement-breakpoint
ALTER TABLE "asset_categories" ADD COLUMN "asset_domain" varchar(32) DEFAULT 'OPERATIONAL_ASSET' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "asset_domain" varchar(32) DEFAULT 'OPERATIONAL_ASSET' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "external_id" varchar(128);--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "supplier_code" varchar(128);--> statement-breakpoint
ALTER TABLE "configuration_items" ADD COLUMN "legacy_reference" varchar(128);--> statement-breakpoint
ALTER TABLE "inventory_catalog_items" ADD COLUMN "tracking_mode" varchar(24) DEFAULT 'BULK' NOT NULL;--> statement-breakpoint
ALTER TABLE "ci_business_pillars" ADD CONSTRAINT "ci_business_pillars_ci_id_configuration_items_id_fk" FOREIGN KEY ("ci_id") REFERENCES "public"."configuration_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ci_business_pillars" ADD CONSTRAINT "ci_business_pillars_business_pillar_id_business_pillars_id_fk" FOREIGN KEY ("business_pillar_id") REFERENCES "public"."business_pillars"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_configuration_items_org_external_id" ON "configuration_items" USING btree ("organisation_id","external_id") WHERE "configuration_items"."external_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_configuration_items_org_legacy_ref" ON "configuration_items" USING btree ("organisation_id","legacy_reference") WHERE "configuration_items"."legacy_reference" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_ci_org_domain" ON "configuration_items" USING btree ("organisation_id","asset_domain");--> statement-breakpoint
ALTER TABLE "asset_categories" ADD CONSTRAINT "chk_asset_categories_domain" CHECK ("asset_categories"."asset_domain" IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET'));--> statement-breakpoint
ALTER TABLE "configuration_items" ADD CONSTRAINT "chk_ci_asset_domain" CHECK ("configuration_items"."asset_domain" IN ('IT_EQUIPMENT', 'OPERATIONAL_ASSET'));--> statement-breakpoint
ALTER TABLE "inventory_catalog_items" ADD CONSTRAINT "chk_inventory_tracking_mode" CHECK ("inventory_catalog_items"."tracking_mode" IN ('BULK', 'CONSUMABLE'));