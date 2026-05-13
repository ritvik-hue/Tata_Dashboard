// Mock data for the FMCG MES application.
// Realistic structure derived from the FMCG Solutions reference doc.

export type MachineStatus = "running" | "idle" | "down" | "warning" | "changeover";

export interface Plant { id: string; name: string; location: string; }
export interface Line { id: string; plantId: string; name: string; product: string; }
export interface Machine {
  id: string; lineId: string; name: string; type: string; ccp: boolean;
  status: MachineStatus; oee: number; availability: number; performance: number; quality: number;
  critical: boolean; parameters: { name: string; value: string; unit: string; spec: string; ok: boolean }[];
}
export interface DowntimeEvent {
  id: string; machineId: string; startTime: string; endTime: string | null;
  duration: number; reason: string | null; category: "mechanical" | "electrical" | "process" | "changeover" | "no-material" | null;
  loggedBy: string | null;
}
export interface RejectionEvent {
  id: string; machineId: string; time: string; qty: number; reason: string;
  category: "scrap" | "rework"; stage: string; loggedBy: string;
}
export interface PlanItem {
  id: string; lineId: string; sku: string; skuName: string; batchNo: string;
  targetQty: number; actualQty: number; rejectedQty: number; startTime: string; endTime: string;
  scheduleStart: string; actualStart?: string; estCompletion?: string;
  machineName: string; mould?: string;
  status: "scheduled" | "active" | "completed" | "delayed" | "aborted";
  oee: number; availability: number; performance: number; quality: number;
  cycleTime: number; idealCycleTime: number;
  availableHours: number; productionHours: number; downtime: number;
  energyPerTon: number;
}
export interface BPRStep {
  step: number; process: string; cat: string; ccp: boolean;
  checked: string; spec: string; corrective: string;
  signedBy?: string; signedAt?: string; status: "ok" | "pending" | "alert";
}
export interface BPR {
  id: string; batchNo: string; lineId: string; product: string; sku: string;
  startTime: string; endTime: string | null; status: "active" | "released" | "hold";
  operator: string; supervisor: string; targetQty: number; actualQty: number;
  steps: BPRStep[]; machines: string[];
}

// One plant = one product family
export const PLANTS: Plant[] = [
  { id: "P1", name: "Pune Plant",      location: "Chakan, MH"     }, // Beverages
  { id: "P2", name: "Indore Plant",    location: "Pithampur, MP"  }, // Cookies
  { id: "P3", name: "Nashik Plant",    location: "Sinnar, MH"     }, // Soap
  { id: "P4", name: "Mumbai Plant",    location: "Bhiwandi, MH"   }, // Masala
  { id: "P5", name: "Bangalore Plant", location: "Hoskote, KA"    }, // Packet Juices
];

export const LINES: Line[] = [
  // Pune — Beverages
  { id: "L2", plantId: "P1", name: "Beverage Line 1", product: "Beverages" },
  // Indore — Cookies
  { id: "L3", plantId: "P2", name: "Cookie Line 1",   product: "Cookies"   },
  // Nashik — Soap
  { id: "L1", plantId: "P3", name: "Soap Line 1",     product: "Soap"      },
  // Mumbai — Masala
  { id: "L4", plantId: "P4", name: "Masala Line 1",   product: "Masala"    },
  // Bangalore — Packet Juices
  { id: "L5", plantId: "P5", name: "Juice Line 1",    product: "Packet Juices" },
];

const mkParam = (name: string, value: string, unit: string, spec: string, ok = true) => ({ name, value, unit, spec, ok });

export const MACHINES: Machine[] = [
  // Soap Line 1
  { id: "M1", lineId: "L1", name: "Saponification Reactor", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.84, availability: 0.92, performance: 0.94, quality: 0.97,
    parameters: [mkParam("Temperature", "92", "°C", "85-95"), mkParam("pH", "9.8", "", "9-10"), mkParam("Reaction time", "42", "min", "40-45")] },
  { id: "M2", lineId: "L1", name: "Plodder / Extruder", type: "Prod", ccp: false, critical: true, status: "running", oee: 0.78, availability: 0.88, performance: 0.91, quality: 0.97,
    parameters: [mkParam("Vacuum", "-720", "mmHg", "<-700"), mkParam("Bar temp", "48", "°C", "45-50")] },
  { id: "M3", lineId: "L1", name: "Stamping Press", type: "Prod", ccp: false, critical: false, status: "warning", oee: 0.62, availability: 0.71, performance: 0.85, quality: 0.95,
    parameters: [mkParam("Stroke rate", "82", "/min", "85-95", false), mkParam("Die temp", "32", "°C", "25-35")] },
  { id: "M4", lineId: "L1", name: "Wrapper", type: "Pack", ccp: false, critical: false, status: "running", oee: 0.81, availability: 0.90, performance: 0.92, quality: 0.98, parameters: [] },
  { id: "M5", lineId: "L1", name: "Check Weigher", type: "QC", ccp: true, critical: true, status: "running", oee: 0.95, availability: 0.99, performance: 0.97, quality: 0.99,
    parameters: [mkParam("Net weight", "100.4", "g", "100±2"), mkParam("Reject rate", "0.4", "%", "<1")] },
  { id: "M6", lineId: "L1", name: "Cartoner", type: "Pack", ccp: false, critical: false, status: "down", oee: 0.0, availability: 0, performance: 0, quality: 0, parameters: [] },

  // Beverage Line 1
  { id: "M7", lineId: "L2", name: "Carbonator", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.86, availability: 0.93, performance: 0.93, quality: 0.99,
    parameters: [mkParam("CO2 vol", "3.8", "vol", "3.7-3.9"), mkParam("Product temp", "3.2", "°C", "<4")] },
  { id: "M8", lineId: "L2", name: "Filler", type: "Prod", ccp: false, critical: true, status: "running", oee: 0.80, availability: 0.89, performance: 0.91, quality: 0.99, parameters: [] },
  { id: "M9", lineId: "L2", name: "Rotary Capper", type: "CCP", ccp: true, critical: true, status: "changeover", oee: 0.0, availability: 0, performance: 0, quality: 0,
    parameters: [mkParam("Torque", "15", "Ncm", "12-18")] },
  { id: "M10", lineId: "L2", name: "Labeller", type: "Pack", ccp: false, critical: false, status: "idle", oee: 0.0, availability: 0, performance: 0, quality: 0, parameters: [] },
  { id: "M11", lineId: "L2", name: "Check Weigher", type: "QC", ccp: true, critical: true, status: "idle", oee: 0.0, availability: 0, performance: 0, quality: 0, parameters: [] },

  // Cookie Line
  { id: "M12", lineId: "L3", name: "Spiral Mixer", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.77, availability: 0.86, performance: 0.91, quality: 0.98,
    parameters: [mkParam("Dough temp", "20", "°C", "18-22")] },
  { id: "M13", lineId: "L3", name: "Rotary Moulder", type: "Prod", ccp: false, critical: true, status: "running", oee: 0.79, availability: 0.88, performance: 0.92, quality: 0.97, parameters: [] },
  { id: "M14", lineId: "L3", name: "Tunnel Oven", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.88, availability: 0.95, performance: 0.94, quality: 0.98,
    parameters: [mkParam("Zone 1", "180", "°C", "175-185"), mkParam("Belt speed", "1.2", "m/min", "1.0-1.4")] },
  { id: "M15", lineId: "L3", name: "Cooling Tunnel", type: "Prod", ccp: false, critical: false, status: "running", oee: 0.92, availability: 0.97, performance: 0.96, quality: 0.99, parameters: [] },
  { id: "M16", lineId: "L3", name: "Flow Wrapper", type: "Pack", ccp: false, critical: false, status: "warning", oee: 0.68, availability: 0.78, performance: 0.86, quality: 0.96, parameters: [] },

  // Masala Line
  { id: "M17", lineId: "L4", name: "Roaster", type: "Prod", ccp: false, critical: true, status: "running", oee: 0.81, availability: 0.90, performance: 0.92, quality: 0.98, parameters: [] },
  { id: "M18", lineId: "L4", name: "Pulveriser", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.74, availability: 0.84, performance: 0.90, quality: 0.97,
    parameters: [mkParam("Mill temp", "58", "°C", "<60"), mkParam("Mesh", "62", "%", ">95% pass 60", false)] },
  { id: "M19", lineId: "L4", name: "Ribbon Blender", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.83, availability: 0.92, performance: 0.93, quality: 0.97, parameters: [] },
  { id: "M20", lineId: "L4", name: "Sachet Packer", type: "Pack", ccp: false, critical: false, status: "down", oee: 0.0, availability: 0, performance: 0, quality: 0, parameters: [] },

  // Juice Line
  { id: "M21", lineId: "L5", name: "Juice Press", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.79, availability: 0.88, performance: 0.92, quality: 0.97, parameters: [] },
  { id: "M22", lineId: "L5", name: "PHE Pasteuriser", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.85, availability: 0.93, performance: 0.93, quality: 0.99,
    parameters: [mkParam("Hold temp", "92", "°C", "90-95"), mkParam("Hold time", "16", "s", "15-20")] },
  { id: "M23", lineId: "L5", name: "Aseptic Filler", type: "CCP", ccp: true, critical: true, status: "running", oee: 0.87, availability: 0.94, performance: 0.94, quality: 0.99, parameters: [] },
  { id: "M24", lineId: "L5", name: "Tetra Wrapper", type: "Pack", ccp: false, critical: false, status: "running", oee: 0.83, availability: 0.92, performance: 0.93, quality: 0.97, parameters: [] },
];

// Stable reference time so SSR and client hydration match.
const now = new Date("2026-05-13T10:30:00.000Z").getTime();
const ago = (m: number) => new Date(now - m * 60_000).toISOString();

export const DOWNTIME_EVENTS: DowntimeEvent[] = [
  { id: "D1", machineId: "M6", startTime: ago(48), endTime: null, duration: 48, reason: null, category: null, loggedBy: null },
  { id: "D2", machineId: "M3", startTime: ago(125), endTime: ago(118), duration: 7, reason: "Die temperature drift", category: "process", loggedBy: "R. Kumar" },
  { id: "D3", machineId: "M9", startTime: ago(22), endTime: null, duration: 22, reason: null, category: null, loggedBy: null },
  { id: "D4", machineId: "M20", startTime: ago(95), endTime: null, duration: 95, reason: null, category: null, loggedBy: null },
  { id: "D5", machineId: "M2", startTime: ago(310), endTime: ago(293), duration: 17, reason: "Vacuum pump seal change", category: "mechanical", loggedBy: "S. Patil" },
  { id: "D6", machineId: "M16", startTime: ago(180), endTime: ago(168), duration: 12, reason: "Film splice", category: "no-material", loggedBy: "A. Singh" },
  { id: "D7", machineId: "M14", startTime: ago(420), endTime: ago(395), duration: 25, reason: "Burner trip — restart sequence", category: "electrical", loggedBy: "S. Patil" },
];

export const REJECTION_EVENTS: RejectionEvent[] = [
  { id: "R1", machineId: "M5", time: ago(15), qty: 14, reason: "Underweight", category: "rework", stage: "Check Weigher", loggedBy: "R. Kumar" },
  { id: "R2", machineId: "M3", time: ago(45), qty: 32, reason: "Edge crack", category: "scrap", stage: "Stamping", loggedBy: "R. Kumar" },
  { id: "R3", machineId: "M16", time: ago(90), qty: 8, reason: "Seal leak", category: "scrap", stage: "Flow Wrapper", loggedBy: "A. Singh" },
  { id: "R4", machineId: "M18", time: ago(140), qty: 6, reason: "Coarse particle", category: "rework", stage: "Pulveriser", loggedBy: "P. Joshi" },
  { id: "R5", machineId: "M14", time: ago(210), qty: 18, reason: "Over-bake colour", category: "scrap", stage: "Oven", loggedBy: "S. Patil" },
  { id: "R6", machineId: "M23", time: ago(60), qty: 3, reason: "Carton seal misalign", category: "scrap", stage: "Aseptic Fill", loggedBy: "M. Rao" },
  { id: "R7", machineId: "M5", time: ago(240), qty: 22, reason: "Overweight", category: "rework", stage: "Check Weigher", loggedBy: "R. Kumar" },
];

const mkPlan = (
  o: Partial<PlanItem> & { id: string; lineId: string; sku: string; skuName: string; batchNo: string; targetQty: number; actualQty: number; startTime: string; endTime: string; status: PlanItem["status"]; machineName: string; }
): PlanItem => ({
  rejectedQty: Math.round(o.actualQty * 0.01),
  scheduleStart: o.startTime,
  actualStart: o.status === "scheduled" ? undefined : o.startTime,
  estCompletion: o.status === "active" || o.status === "delayed" ? o.endTime : undefined,
  mould: "Mould 1",
  oee: 0.72, availability: 0.88, performance: 0.85, quality: 0.96,
  cycleTime: 6.5, idealCycleTime: 5.8,
  availableHours: 8, productionHours: 6.4, downtime: 0.6,
  energyPerTon: 132.4,
  ...o,
});

export const PLAN: PlanItem[] = [
  mkPlan({ id: "PL1", lineId: "L1", sku: "SOAP-LAV-100", skuName: "Lavender Bath Soap 100g", batchNo: "B240513-01", targetQty: 12000, actualQty: 7820, startTime: ago(360), endTime: new Date(now + 90*60_000).toISOString(), status: "active", machineName: "Soap Line 1", mould: "Mould 1", oee: 0.78, availability: 0.92, performance: 0.91, quality: 0.97 }),
  mkPlan({ id: "PL2", lineId: "L2", sku: "BEV-COLA-300", skuName: "Cola 300ml PET", batchNo: "B240513-02", targetQty: 18000, actualQty: 12400, startTime: ago(280), endTime: new Date(now + 120*60_000).toISOString(), status: "active", machineName: "Beverage Line 1", mould: "Mould 2", oee: 0.83 }),
  mkPlan({ id: "PL3", lineId: "L3", sku: "CKE-CHOC-75", skuName: "Choco Chip Cookies 75g", batchNo: "B240513-03", targetQty: 9000, actualQty: 6300, startTime: ago(240), endTime: new Date(now + 60*60_000).toISOString(), status: "active", machineName: "Cookie Line 1", mould: "Mould 1" }),
  mkPlan({ id: "PL4", lineId: "L4", sku: "MAS-GAR-50", skuName: "Garam Masala 50g", batchNo: "B240513-04", targetQty: 15000, actualQty: 4200, startTime: ago(180), endTime: new Date(now + 220*60_000).toISOString(), status: "delayed", machineName: "Masala Line 1", mould: "Mould 3", oee: 0.54, availability: 0.71 }),
  mkPlan({ id: "PL5", lineId: "L5", sku: "JUI-MNG-200", skuName: "Mango Nectar 200ml Tetra", batchNo: "B240513-05", targetQty: 20000, actualQty: 14200, startTime: ago(300), endTime: new Date(now + 80*60_000).toISOString(), status: "active", machineName: "Juice Line 1", mould: "Mould 2", oee: 0.86 }),
  mkPlan({ id: "PL6", lineId: "L1", sku: "SOAP-ROSE-100", skuName: "Rose Bath Soap 100g", batchNo: "B240513-06", targetQty: 12000, actualQty: 0, startTime: new Date(now + 120*60_000).toISOString(), endTime: new Date(now + 480*60_000).toISOString(), status: "scheduled", machineName: "Soap Line 1" }),
  mkPlan({ id: "PL7", lineId: "L3", sku: "CKE-OAT-75", skuName: "Oat Cookies 75g", batchNo: "B240513-07", targetQty: 9000, actualQty: 0, startTime: new Date(now + 90*60_000).toISOString(), endTime: new Date(now + 380*60_000).toISOString(), status: "scheduled", machineName: "Cookie Line 1", mould: "Mould 2" }),
  mkPlan({ id: "PL8", lineId: "L2", sku: "BEV-LEM-300", skuName: "Lemon Soda 300ml PET", batchNo: "B240513-08", targetQty: 18000, actualQty: 0, startTime: new Date(now + 200*60_000).toISOString(), endTime: new Date(now + 540*60_000).toISOString(), status: "scheduled", machineName: "Beverage Line 1" }),
  mkPlan({ id: "PL9", lineId: "L4", sku: "MAS-CHA-50", skuName: "Chai Masala 50g", batchNo: "B240513-09", targetQty: 12000, actualQty: 3200, startTime: ago(420), endTime: ago(60), status: "aborted", machineName: "Masala Line 1", mould: "Mould 1", oee: 0.31, availability: 0.45 }),
  mkPlan({ id: "PL10", lineId: "L1", sku: "SOAP-NEEM-100", skuName: "Neem Bath Soap 100g", batchNo: "B240512-11", targetQty: 12000, actualQty: 12000, startTime: ago(900), endTime: ago(540), status: "completed", machineName: "Soap Line 1", oee: 0.88, availability: 0.95, performance: 0.94, quality: 0.99 }),
  mkPlan({ id: "PL11", lineId: "L3", sku: "CKE-BUTTER-75", skuName: "Butter Cookies 75g", batchNo: "B240512-12", targetQty: 9000, actualQty: 9000, startTime: ago(820), endTime: ago(420), status: "completed", machineName: "Cookie Line 1", mould: "Mould 3", oee: 0.85 }),
];

export const BPRS: BPR[] = LINES.map((line, i) => {
  const plan = PLAN.find((p) => p.lineId === line.id && p.status === "active");
  if (!plan) return null;
  const machines = MACHINES.filter((m) => m.lineId === line.id).map((m) => m.id);
  const steps: BPRStep[] = [
    { step: 1, process: "RM Receiving", cat: "QC", ccp: false, checked: "COA, lot, weight", spec: "Per spec", corrective: "Quarantine", status: "ok", signedBy: "QA-1", signedAt: ago(360) },
    { step: 2, process: "Process Start", cat: "Prod", ccp: true, checked: "Setpoints, recipe", spec: "Recipe locked", corrective: "Re-verify", status: "ok", signedBy: plan.batchNo, signedAt: ago(340) },
    { step: 3, process: "In-Process CCP", cat: "Prod", ccp: true, checked: "Temp / pH / time", spec: "Within range", corrective: "Stop, escalate", status: i === 3 ? "alert" : "ok", signedAt: ago(180) },
    { step: 4, process: "Check Weigher", cat: "QC", ccp: true, checked: "Net fill, reject %", spec: "±2g", corrective: "Auto-reject", status: "ok", signedAt: ago(60) },
    { step: 5, process: "Secondary Pack", cat: "Pack", ccp: false, checked: "Count, label, code", spec: "Exact", corrective: "Recount", status: "pending" },
    { step: 6, process: "Batch Release", cat: "QC", ccp: false, checked: "All CCPs signed, allergen swab", spec: "<1mg/kg", corrective: "Hold", status: "pending" },
  ];
  return {
    id: `BPR-${plan.batchNo}`, batchNo: plan.batchNo, lineId: line.id, product: line.product, sku: plan.sku,
    startTime: plan.startTime, endTime: null, status: "active",
    operator: "R. Kumar", supervisor: "S. Patil", targetQty: plan.targetQty, actualQty: plan.actualQty,
    steps, machines,
  } as BPR;
}).filter(Boolean) as BPR[];

export const DOWNTIME_REASONS = [
  { code: "MECH-01", label: "Mechanical breakdown", category: "mechanical" as const },
  { code: "MECH-02", label: "Bearing / seal failure", category: "mechanical" as const },
  { code: "ELEC-01", label: "Electrical fault / trip", category: "electrical" as const },
  { code: "ELEC-02", label: "Sensor failure", category: "electrical" as const },
  { code: "PROC-01", label: "Process parameter drift", category: "process" as const },
  { code: "PROC-02", label: "CIP / cleaning in progress", category: "process" as const },
  { code: "CHG-01", label: "SKU changeover", category: "changeover" as const },
  { code: "CHG-02", label: "Format change", category: "changeover" as const },
  { code: "MAT-01", label: "No material", category: "no-material" as const },
  { code: "MAT-02", label: "Upstream starvation", category: "no-material" as const },
];

export const REJECTION_REASONS = [
  "Underweight", "Overweight", "Edge crack", "Seal leak", "Coarse particle",
  "Off colour", "Over-bake", "Under-bake", "Mis-label", "Cap loose", "Foreign body", "Allergen risk",
];

// Aggregated helpers
export const oeeBy = (lineId?: string) => {
  const list = MACHINES.filter((m) => (!lineId || m.lineId === lineId) && m.status !== "idle" && m.status !== "down");
  if (!list.length) return { oee: 0, a: 0, p: 0, q: 0 };
  const a = list.reduce((s, m) => s + m.availability, 0) / list.length;
  const p = list.reduce((s, m) => s + m.performance, 0) / list.length;
  const q = list.reduce((s, m) => s + m.quality, 0) / list.length;
  return { oee: a * p * q, a, p, q };
};

export const trendData = (days = 7) =>
  Array.from({ length: days }, (_, i) => ({
    label: `D-${days - 1 - i}`,
    A: 0.85 + Math.sin(i) * 0.06,
    P: 0.88 + Math.cos(i / 2) * 0.05,
    Q: 0.96 + Math.sin(i / 3) * 0.02,
    OEE: (0.85 + Math.sin(i) * 0.06) * (0.88 + Math.cos(i / 2) * 0.05) * (0.96 + Math.sin(i / 3) * 0.02),
  }));

export const downtimePareto = () => {
  const buckets: Record<string, number> = {};
  DOWNTIME_EVENTS.forEach((d) => {
    const k = d.reason ?? "Unassigned";
    buckets[k] = (buckets[k] ?? 0) + d.duration;
  });
  return Object.entries(buckets).map(([reason, minutes]) => ({ reason, minutes })).sort((a, b) => b.minutes - a.minutes);
};

export const rejectionPareto = () => {
  const buckets: Record<string, number> = {};
  REJECTION_EVENTS.forEach((r) => {
    buckets[r.reason] = (buckets[r.reason] ?? 0) + r.qty;
  });
  return Object.entries(buckets).map(([reason, qty]) => ({ reason, qty })).sort((a, b) => b.qty - a.qty);
};

export const machineById = (id: string) => MACHINES.find((m) => m.id === id);
export const lineById = (id: string) => LINES.find((l) => l.id === id);
export const plantById = (id: string) => PLANTS.find((p) => p.id === id);
export const bprNoOf = (p: PlanItem) => `BPR-${p.batchNo}`;
