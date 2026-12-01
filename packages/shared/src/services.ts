import { z } from "zod";

export const serviceTypes = [
  "custom-software",
  "saas",
  "erp-crm",
  "inventory-warehouse",
  "logistics-fleet",
  "hospital-education",
  "ai-automation",
  "backend-api",
  "modernization",
  "mvp",
] as const;

export const serviceTypeSchema = z.enum(serviceTypes);

export type ServiceType = z.infer<typeof serviceTypeSchema>;

export const serviceLabels: Record<ServiceType, string> = {
  "custom-software": "Custom software",
  saas: "SaaS application",
  "erp-crm": "ERP / CRM",
  "inventory-warehouse": "Inventory & warehouse",
  "logistics-fleet": "Logistics & fleet",
  "hospital-education": "Hospital & education systems",
  "ai-automation": "AI apps & automation",
  "backend-api": "Backend & API integrations",
  modernization: "Application modernization",
  mvp: "Startup MVP",
};
