// Mock data for the /production console.
// Lines, machines, parameter snapshots, recommendations.

export type LineStatus = "running" | "slow" | "ccp_alert" | "changeover" | "down";
export type MachineDot = "green" | "amber" | "red" | "grey" | "purple";
export type RecCategory =
  | "process_parameter"
  | "deviation_response"
  | "quality_optimisation"
  | "maintenance_forecast"
  | "changeover_cleaning";
export type RecPriority = "high" | "med" | "low";

export interface ParamSnap {
  name: string;
  value: string;
  unit?: string;
  spec?: string;
  ok: boolean;
  warn?: boolean;
  trend?: number[]; // last 60 min, ~12 pts
}

export interface ProdMachine {
  id: string;
  name: string;
  step: number;
  type: "CCP" | "Prod" | "Pack" | "QC";
  ccp: boolean;
  status: MachineDot;
  oee: number;
  availability: number;
  performance: number;
  quality: number;
  parameters: ParamSnap[];
}

export interface ProdLine {
  id: string;
  name: string;
  plant: string;
  product: string;
  oee: number;
  status: LineStatus;
  outputNow: number;
  outputTarget: number;
  rateNow: number;
  rateTarget: number;
  availability: number;
  performance: number;
  quality: number;
  spark: number[]; // last hour throughput
  machines: ProdMachine[];
  alerts: { time: string; severity: "high" | "med" | "low"; text: string }[];
}

const spark = (base: number, n = 24, jitter = 0.06) =>
  Array.from({ length: n }, (_, i) =>
    Math.max(0, base * (1 + Math.sin(i * 0.7) * jitter + (Math.random() - 0.5) * jitter)),
  );

const trend = (base: number, n = 12, jitter = 0.04) =>
  Array.from({ length: n }, (_, i) =>
    base * (1 + Math.sin(i * 0.6) * jitter + (Math.random() - 0.5) * jitter),
  );

const p = (
  name: string,
  value: string,
  spec: string,
  ok = true,
  warn = false,
  unit = "",
  base = 100,
): ParamSnap => ({ name, value, unit, spec, ok, warn, trend: trend(base) });

/* ─────────── BEVERAGE LINE 1 ─────────── */
const beverage: ProdLine = {
  id: "bev1",
  name: "Beverage Line 1",
  plant: "Pune Plant",
  product: "Cola 300ml PET",
  oee: 0.83,
  status: "running",
  outputNow: 12400,
  outputTarget: 18000,
  rateNow: 1840,
  rateTarget: 2100,
  availability: 0.88,
  performance: 0.85,
  quality: 0.96,
  spark: spark(1800, 30, 0.08),
  alerts: [
    { time: "2m ago", severity: "med", text: "Capper torque drift on head 4" },
    { time: "18m ago", severity: "low", text: "Filler foam events ×2" },
  ],
  machines: [
    {
      id: "ro", step: 1, name: "RO Plant + UV", type: "CCP", ccp: true,
      status: "green", oee: 0.91, availability: 0.95, performance: 0.96, quality: 0.99,
      parameters: [
        p("Permeate TDS", "4", "<10 ppm", true, false, "ppm", 4),
        p("Conductivity", "8.2", "<15 µS/cm", true, false, "µS/cm", 8),
        p("Membrane pressure", "12.4", "10-15 bar", true, false, "bar", 12),
        p("UV intensity", "92", ">80 %", true, false, "%", 92),
      ],
    },
    {
      id: "syr", step: 2, name: "Syrup Tank", type: "Prod", ccp: false,
      status: "green", oee: 0.88, availability: 0.93, performance: 0.94, quality: 0.99,
      parameters: [
        p("Brix", "41.4", "41.2 ±0.5°", true, false, "°", 41),
        p("pH", "3.2", "3.0–3.5", true, false, "", 3.2),
        p("Temp", "21", "18-24 °C", true, false, "°C", 21),
        p("Tank level", "62", "20-80 %", true, false, "%", 62),
      ],
    },
    {
      id: "carb", step: 3, name: "Carbonator", type: "CCP", ccp: true,
      status: "green", oee: 0.86, availability: 0.93, performance: 0.93, quality: 0.99,
      parameters: [
        p("CO₂ vol", "3.8", "3.6–4.0", true, false, "vol", 3.8),
        p("Product temp", "3.2", "<4 °C", true, false, "°C", 3.2),
        p("CO₂ pressure", "4.6", "4.2-4.8 bar", true, false, "bar", 4.6),
        p("Blend ratio", "1:5.2", "1:5.0-5.5", true, false, "", 5.2),
        p("Refrigeration temp", "1.4", "1-3 °C", true, false, "°C", 1.4),
      ],
    },
    {
      id: "phe", step: 4, name: "PHE Pasteuriser", type: "CCP", ccp: true,
      status: "green", oee: 0.87, availability: 0.94, performance: 0.94, quality: 0.99,
      parameters: [
        p("Outlet temp", "74.2", "≥72 °C", true, false, "°C", 74),
        p("Hold time", "16", "≥15 s", true, false, "s", 16),
        p("Flow rate", "8400", "8000-9000 L/h", true, false, "L/h", 8400),
        p("Diff pressure", "0.32", "<0.5 bar", true, false, "bar", 0.32),
        p("Divert valve", "Forward", "Forward", true, false, "", 1),
      ],
    },
    {
      id: "fil", step: 5, name: "Rotary Filler", type: "Prod", ccp: false,
      status: "green", oee: 0.82, availability: 0.91, performance: 0.91, quality: 0.99,
      parameters: [
        p("Fill volume (avg 12 heads)", "300.4", "300 ±2 ml", true, false, "ml", 300),
        p("Filler speed", "52000", "≤58000 bph", true, false, "bph", 52000),
        p("Foam events", "2", "<5 /hr", true, false, "/hr", 2),
        p("Nozzle temp", "5.1", "<8 °C", true, false, "°C", 5),
      ],
    },
    {
      id: "cap", step: 6, name: "Rotary Capper", type: "CCP", ccp: true,
      status: "amber", oee: 0.79, availability: 0.88, performance: 0.91, quality: 0.98,
      parameters: [
        p("Torque (avg)", "14.5", "12-18 Ncm", true, true, "Ncm", 14.5),
        p("Cap supply", "OK", "OK", true, false, "", 1),
        p("Head 4 vibration", "1.4", "<1.0 g", false, true, "g", 1.4),
        p("Pull test", "Pass", "Pass", true, false, "", 1),
      ],
    },
    {
      id: "lab", step: 7, name: "Labeller + Coder", type: "Pack", ccp: false,
      status: "green", oee: 0.84, availability: 0.92, performance: 0.93, quality: 0.98,
      parameters: [
        p("Label placement", "OK", "±1 mm", true, false, "", 1),
        p("Ink level", "62", ">15 %", true, false, "%", 62),
        p("Vision pass rate", "99.4", ">99 %", true, false, "%", 99),
        p("Date code", "Verified", "Verified", true, false, "", 1),
      ],
    },
    {
      id: "cw", step: 8, name: "Check Weigher", type: "CCP", ccp: true,
      status: "green", oee: 0.95, availability: 0.99, performance: 0.97, quality: 0.99,
      parameters: [
        p("Net weight", "300.2", "300 ±2 ml", true, false, "ml", 300),
        p("Cpk", "1.47", ">1.33", true, false, "", 1.47),
        p("Reject rate", "0.8", "<1.5 %", true, false, "%", 0.8),
        p("Last calibration", "06:00", "<24h", true, false, "", 1),
      ],
    },
  ],
};

/* ─────────── COOKIE LINE 1 ─────────── */
const cookie: ProdLine = {
  id: "ck1",
  name: "Cookie Line 1",
  plant: "Indore Plant",
  product: "Choco Chip Cookies 75g",
  oee: 0.71,
  status: "ccp_alert",
  outputNow: 6300,
  outputTarget: 9000,
  rateNow: 1100,
  rateTarget: 1300,
  availability: 0.82,
  performance: 0.87,
  quality: 0.99,
  spark: spark(1100, 30, 0.10),
  alerts: [
    { time: "Just now", severity: "high", text: "Tunnel Oven Z3 197°C — under spec" },
    { time: "5m ago", severity: "high", text: "Cooling exit temp 38°C — above spec" },
    { time: "22m ago", severity: "med", text: "Mixer dough temp drifting up" },
  ],
  machines: [
    {
      id: "mix", step: 1, name: "Planetary Mixer", type: "CCP", ccp: true,
      status: "amber", oee: 0.77, availability: 0.86, performance: 0.91, quality: 0.98,
      parameters: [
        p("Dough temp", "22.4", "18-22 °C", false, true, "°C", 22.4),
        p("Mix time", "8.2", "8-10 min", true, false, "min", 8),
        p("Paddle speed", "62", "55-65 rpm", true, false, "rpm", 62),
        p("Ingredient weights", "OK", "±0.5 %", true, false, "", 1),
      ],
    },
    {
      id: "moul", step: 2, name: "Rotary Moulder", type: "Prod", ccp: false,
      status: "green", oee: 0.79, availability: 0.88, performance: 0.92, quality: 0.97,
      parameters: [
        p("Sheet thickness", "8.1", "8 ±0.3 mm", true, false, "mm", 8),
        p("Die roll speed", "12", "10-14 rpm", true, false, "rpm", 12),
        p("Unit weight", "9.8", "10 ±2 g", true, false, "g", 10),
        p("Deposit pitch", "OK", "±1 mm", true, false, "", 1),
      ],
    },
    {
      id: "oven", step: 3, name: "Tunnel Oven", type: "CCP", ccp: true,
      status: "red", oee: 0.62, availability: 0.71, performance: 0.85, quality: 0.97,
      parameters: [
        p("Z1 temp", "180", "175-185 °C", true, false, "°C", 180),
        p("Z2 temp", "195", "190-200 °C", true, false, "°C", 195),
        p("Z3 temp", "197", "200-210 °C", false, true, "°C", 197),
        p("Z4 temp", "210", "205-215 °C", true, false, "°C", 210),
        p("Z5 temp", "200", "195-205 °C", true, false, "°C", 200),
        p("Z6 temp", "180", "175-185 °C", true, false, "°C", 180),
        p("Band speed", "1.4", "1.2-1.6 m/s", true, false, "m/s", 1.4),
        p("Exit moisture", "3.2", "<4 %", true, false, "%", 3.2),
        p("Exit L*", "62", "60-68", true, false, "", 62),
        p("Z3 element current", "8.2", "6-7 A", false, true, "A", 8.2),
      ],
    },
    {
      id: "cool", step: 4, name: "Cooling Conveyor", type: "CCP", ccp: true,
      status: "red", oee: 0.74, availability: 0.85, performance: 0.89, quality: 0.97,
      parameters: [
        p("Cookie exit temp", "38", "<35 °C", false, true, "°C", 38),
        p("Belt speed", "0.42", "0.4-0.5 m/s", true, false, "m/s", 0.42),
        p("Ambient temp", "26", "20-28 °C", true, false, "°C", 26),
        p("Humidity", "48", "<55 %", true, false, "%", 48),
      ],
    },
    {
      id: "wrap", step: 5, name: "HFFS Flow Wrap", type: "Pack", ccp: false,
      status: "amber", oee: 0.68, availability: 0.78, performance: 0.86, quality: 0.96,
      parameters: [
        p("Seal jaw temp", "142", "140-150 °C", true, false, "°C", 142),
        p("Dwell", "0.3", "0.25-0.4 s", true, false, "s", 0.3),
        p("Film speed", "62", "55-70 m/min", true, false, "m/min", 62),
        p("N₂ flow", "8.4", "8-10 L/min", true, false, "L/min", 8),
        p("O₂ residual", "2.1", "<3 %", true, false, "%", 2.1),
        p("Vision reject", "0.6", "<1 %", true, false, "%", 0.6),
      ],
    },
    {
      id: "ckcw", step: 6, name: "Check Weigher", type: "CCP", ccp: true,
      status: "green", oee: 0.94, availability: 0.99, performance: 0.96, quality: 0.99,
      parameters: [
        p("Pack weight", "75.4", "75 ±2 g", true, false, "g", 75),
        p("Cpk", "1.42", ">1.33", true, false, "", 1.42),
        p("Reject rate", "1.1", "<1.5 %", true, false, "%", 1.1),
        p("Last calibration", "06:00", "<24h", true, false, "", 1),
      ],
    },
  ],
};

/* ─────────── SOAP LINE 1 ─────────── */
const soap: ProdLine = {
  id: "sp1",
  name: "Soap Line 1",
  plant: "Nashik Plant",
  product: "Lavender Bath Soap 100g",
  oee: 0.82,
  status: "running",
  outputNow: 7820,
  outputTarget: 12000,
  rateNow: 980,
  rateTarget: 1100,
  availability: 0.92,
  performance: 0.91,
  quality: 0.97,
  spark: spark(1000, 30, 0.07),
  alerts: [
    { time: "1m ago", severity: "high", text: "Plodder vacuum 11 mbar > spec" },
    { time: "12m ago", severity: "med", text: "Mill roll 2 surface 48°C" },
  ],
  machines: [
    {
      id: "sap", step: 1, name: "Saponification Reactor", type: "CCP", ccp: true,
      status: "green", oee: 0.86, availability: 0.94, performance: 0.93, quality: 0.99,
      parameters: [
        p("Reaction temp", "89", "80-90 °C", true, false, "°C", 89),
        p("Jacket pressure", "2.1", "1.5-2.5 bar", true, false, "bar", 2.1),
        p("NaOH dose", "OK", "Recipe", true, false, "", 1),
        p("Free alkali", "0.08", "<0.1 %", true, false, "%", 0.08),
        p("Reaction time", "42", "40-45 min", true, false, "min", 42),
      ],
    },
    {
      id: "vd", step: 2, name: "Vacuum Dryer", type: "Prod", ccp: false,
      status: "green", oee: 0.84, availability: 0.93, performance: 0.92, quality: 0.99,
      parameters: [
        p("Inlet temp", "120", "115-125 °C", true, false, "°C", 120),
        p("Outlet temp", "65", "60-70 °C", true, false, "°C", 65),
        p("Vacuum pressure", "20", "15-25 mbar", true, false, "mbar", 20),
        p("Exit moisture", "12", "10-14 %", true, false, "%", 12),
      ],
    },
    {
      id: "mill", step: 3, name: "3-Roll Mill", type: "Prod", ccp: false,
      status: "amber", oee: 0.78, availability: 0.88, performance: 0.90, quality: 0.98,
      parameters: [
        p("Roll gap", "0.2", "0.15-0.25 mm", true, false, "mm", 0.2),
        p("Roll pressure", "32", "28-36 bar", true, false, "bar", 32),
        p("Roll 2 surface temp", "48", "<45 °C", false, true, "°C", 48),
        p("Fragrance dose", "OK", "Recipe", true, false, "", 1),
      ],
    },
    {
      id: "plod", step: 4, name: "Duplex Plodder", type: "CCP", ccp: true,
      status: "red", oee: 0.72, availability: 0.82, performance: 0.89, quality: 0.98,
      parameters: [
        p("Vacuum", "11", "<10 mbar", false, true, "mbar", 11),
        p("Screw speed", "32", "28-36 rpm", true, false, "rpm", 32),
        p("Screw torque", "82", "<90 %", true, false, "%", 82),
        p("Die temp", "44", "40-48 °C", true, false, "°C", 44),
      ],
    },
    {
      id: "cut", step: 5, name: "Stamping Cutter", type: "Prod", ccp: false,
      status: "green", oee: 0.83, availability: 0.92, performance: 0.93, quality: 0.97,
      parameters: [
        p("Cut length", "62", "60-64 mm", true, false, "mm", 62),
        p("Bar weight inline", "98", "100 ±3 g", true, false, "g", 98),
        p("Bar surface temp", "36", "30-40 °C", true, false, "°C", 36),
        p("Stamp pressure", "18", "16-20 bar", true, false, "bar", 18),
      ],
    },
    {
      id: "swr", step: 6, name: "HFFS Flow Wrap", type: "Pack", ccp: false,
      status: "green", oee: 0.81, availability: 0.90, performance: 0.92, quality: 0.98,
      parameters: [
        p("Seal jaw temp", "138", "135-145 °C", true, false, "°C", 138),
        p("Vision reject", "0.4", "<1 %", true, false, "%", 0.4),
        p("Registration error", "0.2", "<0.5 mm", true, false, "mm", 0.2),
      ],
    },
    {
      id: "scw", step: 7, name: "Check Weigher", type: "CCP", ccp: true,
      status: "green", oee: 0.95, availability: 0.99, performance: 0.97, quality: 0.99,
      parameters: [
        p("Pack weight", "100.4", "100 ±3 g", true, false, "g", 100),
        p("Cpk", "1.52", ">1.33", true, false, "", 1.52),
        p("Reject rate", "0.7", "<1.5 %", true, false, "%", 0.7),
      ],
    },
  ],
};

/* ─────────── MASALA LINE 1 ─────────── */
const masala: ProdLine = {
  id: "ms1",
  name: "Masala Line 1",
  plant: "Mumbai Plant",
  product: "Garam Masala 100g",
  oee: 0.78,
  status: "slow",
  outputNow: 4200,
  outputTarget: 7500,
  rateNow: 620,
  rateTarget: 850,
  availability: 0.85,
  performance: 0.79,
  quality: 0.97,
  spark: spark(700, 30, 0.12),
  alerts: [
    { time: "Just now", severity: "high", text: "Pin Mill exit 62°C — engage backup blower" },
    { time: "8m ago", severity: "high", text: "VFFS O₂ residual 3.2%" },
  ],
  machines: [
    {
      id: "dest", step: 1, name: "Destoner + Colour Sorter", type: "Prod", ccp: false,
      status: "green", oee: 0.84, availability: 0.93, performance: 0.92, quality: 0.99,
      parameters: [
        p("Air flow", "1200", "1000-1400 m³/h", true, false, "m³/h", 1200),
        p("Sorter sensitivity", "92", "85-95 %", true, false, "%", 92),
        p("Foreign matter reject", "0.4", "<1 %", true, false, "%", 0.4),
      ],
    },
    {
      id: "rst", step: 2, name: "Rotary Roaster", type: "Prod", ccp: false,
      status: "amber", oee: 0.76, availability: 0.86, performance: 0.91, quality: 0.97,
      parameters: [
        p("Drum temp", "145", "130-140 °C", false, true, "°C", 145),
        p("Residence time", "8", "7-9 min", true, false, "min", 8),
        p("Exit moisture", "6.4", "<8 %", true, false, "%", 6),
        p("Colour L*", "38", "40-55", false, true, "", 38),
        p("Gas consumption", "12", "<15 m³/h", true, false, "m³/h", 12),
      ],
    },
    {
      id: "mil", step: 3, name: "Pin Mill", type: "CCP", ccp: true,
      status: "red", oee: 0.74, availability: 0.84, performance: 0.90, quality: 0.97,
      parameters: [
        p("Rotor speed", "5200", "5000-5500 rpm", true, false, "rpm", 5200),
        p("Motor current", "62", "<70 %", true, false, "%", 62),
        p("Exit temp", "62", "<55 °C", false, true, "°C", 62),
        p("Particle size", "95", ">95% < 60-mesh", true, false, "%", 95),
        p("Screen wear", "12", "<25 %", true, false, "%", 12),
      ],
    },
    {
      id: "blnd", step: 4, name: "Ribbon Blender", type: "CCP", ccp: true,
      status: "green", oee: 0.83, availability: 0.92, performance: 0.93, quality: 0.97,
      parameters: [
        p("Blend time", "28", "22-30 min", true, false, "min", 28),
        p("Paddle torque", "62", "<75 %", true, false, "%", 62),
        p("Recipe weights", "OK", "±0.5 %", true, false, "", 1),
        p("Internal temp", "32", "<40 °C", true, false, "°C", 32),
      ],
    },
    {
      id: "sift", step: 5, name: "Vibro Sifter + MD", type: "CCP", ccp: true,
      status: "green", oee: 0.88, availability: 0.94, performance: 0.95, quality: 0.99,
      parameters: [
        p("Mesh integrity", "OK", "OK", true, false, "", 1),
        p("Oversize", "1.2", "<3 %", true, false, "%", 1.2),
        p("MD sensitivity", "1.5/2.5", "≤1.5/2.5 mm", true, false, "mm", 1.5),
        p("Last challenge", "06:00", "<8h", true, false, "", 1),
      ],
    },
    {
      id: "vffs", step: 6, name: "VFFS Machine", type: "CCP", ccp: true,
      status: "red", oee: 0.71, availability: 0.81, performance: 0.89, quality: 0.97,
      parameters: [
        p("Auger fill weight", "100.4", "100 ±2 g", true, false, "g", 100),
        p("Auger speed", "82", "70-90 rpm", true, false, "rpm", 82),
        p("Jaw temp", "162", "155-170 °C", true, false, "°C", 162),
        p("N₂ flow", "6.4", "8-10 L/min", false, true, "L/min", 6),
        p("O₂ residual", "3.2", "<3 %", false, true, "%", 3.2),
      ],
    },
    {
      id: "mcw", step: 7, name: "Check Weigher", type: "CCP", ccp: true,
      status: "green", oee: 0.93, availability: 0.99, performance: 0.96, quality: 0.99,
      parameters: [
        p("Pack weight", "100.2", "100 ±2 g", true, false, "g", 100),
        p("Cpk", "1.38", ">1.33", true, false, "", 1.38),
        p("Reject rate", "1.2", "<1.5 %", true, false, "%", 1.2),
      ],
    },
  ],
};

/* ─────────── JUICE LINE 1 ─────────── */
const juice: ProdLine = {
  id: "jc1",
  name: "Juice Line 1",
  plant: "Bangalore Plant",
  product: "Mango Nectar 200ml Tetra",
  oee: 0.68,
  status: "ccp_alert",
  outputNow: 14200,
  outputTarget: 20000,
  rateNow: 1700,
  rateTarget: 2000,
  availability: 0.81,
  performance: 0.84,
  quality: 0.99,
  spark: spark(1700, 30, 0.09),
  alerts: [
    { time: "1m ago", severity: "high", text: "Filter ∆P 0.62 bar — replace cartridge" },
    { time: "6m ago", severity: "high", text: "H₂O₂ residual 0.45 ppm — approaching limit" },
  ],
  machines: [
    {
      id: "fr", step: 1, name: "Fruit Receiving", type: "QC", ccp: false,
      status: "green", oee: 0.86, availability: 0.94, performance: 0.93, quality: 0.98,
      parameters: [
        p("Incoming Brix", "14.2", "13-16°", true, false, "°", 14),
        p("pH", "3.8", "3.5-4.2", true, false, "", 3.8),
        p("Pesticide", "Pass", "Pass", true, false, "", 1),
        p("Mould count", "<10", "<100 cfu/g", true, false, "cfu/g", 10),
      ],
    },
    {
      id: "ext", step: 2, name: "Centrifugal Extractor", type: "Prod", ccp: false,
      status: "amber", oee: 0.78, availability: 0.88, performance: 0.91, quality: 0.97,
      parameters: [
        p("Press force", "12", "10-14 bar", true, false, "bar", 12),
        p("Pulp %", "22", "<18 %", false, true, "%", 22),
        p("Exit temp", "28", "<32 °C", true, false, "°C", 28),
        p("Yield", "72", ">70 %", true, false, "%", 72),
      ],
    },
    {
      id: "filt", step: 3, name: "Cartridge Filter", type: "Prod", ccp: false,
      status: "red", oee: 0.62, availability: 0.71, performance: 0.86, quality: 0.97,
      parameters: [
        p("Diff pressure", "0.62", "<0.5 bar", false, true, "bar", 0.62),
        p("Flow rate", "6200", "6000-7000 L/h", true, false, "L/h", 6200),
        p("Turbidity", "1.4", "<2 NTU", true, false, "NTU", 1.4),
      ],
    },
    {
      id: "uht", step: 4, name: "UHT Tubular Unit", type: "CCP", ccp: true,
      status: "amber", oee: 0.81, availability: 0.89, performance: 0.92, quality: 0.99,
      parameters: [
        p("Outlet temp", "136", "≥135 °C", true, false, "°C", 136),
        p("Hold time", "4.2", "≥4 s", true, false, "s", 4.2),
        p("Flow rate", "5800", "5500-6200 L/h", true, false, "L/h", 5800),
        p("Steam pressure", "8.4", "8-10 bar", true, false, "bar", 8.4),
        p("Divert events", "2", "0 /week", false, true, "/wk", 2),
      ],
    },
    {
      id: "atk", step: 5, name: "Aseptic Tank", type: "CCP", ccp: true,
      status: "green", oee: 0.88, availability: 0.95, performance: 0.94, quality: 0.99,
      parameters: [
        p("Tank pressure", "0.4", "0.3-0.5 bar", true, false, "bar", 0.4),
        p("SIP timestamp", "05:42", "<8h", true, false, "", 1),
        p("Brix", "14.0", "13-15°", true, false, "°", 14),
        p("pH", "3.8", "3.5-4.2", true, false, "", 3.8),
      ],
    },
    {
      id: "tpf", step: 6, name: "Tetra Pak Filler", type: "CCP", ccp: true,
      status: "amber", oee: 0.72, availability: 0.82, performance: 0.89, quality: 0.99,
      parameters: [
        p("H₂O₂ residual", "0.45", "<0.5 ppm", false, true, "ppm", 0.45),
        p("Fill volume", "200.4", "200 ±2 ml", true, false, "ml", 200),
        p("Jaw temp", "168", "165-175 °C", true, false, "°C", 168),
        p("Tunnel temp", "62", "60-65 °C", true, false, "°C", 62),
        p("Vision reject", "0.8", "<1.5 %", true, false, "%", 0.8),
      ],
    },
    {
      id: "jcw", step: 7, name: "Check Weigher + Vision", type: "CCP", ccp: true,
      status: "green", oee: 0.94, availability: 0.99, performance: 0.96, quality: 0.99,
      parameters: [
        p("Fill weight", "200.2", "200 ±2 ml", true, false, "ml", 200),
        p("Seal vision pass", "99.6", ">99 %", true, false, "%", 99.6),
        p("Leak test", "Pass", "Pass", true, false, "", 1),
      ],
    },
  ],
};

export const PROD_LINES: ProdLine[] = [beverage, cookie, soap, masala, juice];

/* ─────────── ANALYSIS DATA ─────────── */
export const oeeTrend = (days = 7) =>
  Array.from({ length: days }, (_, i) => {
    const base = 0.78 + Math.sin(i * 0.7) * 0.05;
    return {
      label: `D-${days - 1 - i}`,
      OEE: +(base).toFixed(3),
      A: +(0.86 + Math.sin(i) * 0.04).toFixed(3),
      P: +(0.91 + Math.cos(i) * 0.03).toFixed(3),
      Q: +(0.97 + Math.sin(i * 1.3) * 0.01).toFixed(3),
      Target: 0.75,
    };
  });

export const productionVsPlan = (days = 7) =>
  Array.from({ length: days }, (_, i) => {
    const plan = 18000;
    const good = Math.round(plan * (0.78 + Math.sin(i) * 0.08));
    const reject = Math.round(plan * 0.02);
    return {
      label: `D-${days - 1 - i}`,
      Good: good,
      Rejected: reject,
      Shortfall: Math.max(0, plan - good - reject),
      Plan: plan,
    };
  });

export const hoursAnalysis = (days = 7) =>
  Array.from({ length: days }, (_, i) => ({
    label: `D-${days - 1 - i}`,
    Run: 380 + Math.round(Math.sin(i) * 30),
    PlannedDT: 30,
    UnplannedDT: 40 + Math.round(Math.cos(i) * 15),
    Changeover: 25,
    Idle: 15,
  }));

export const downtimePareto = [
  { reason: "Mechanical Stop",      planned: 0,   unplanned: 220 },
  { reason: "Changeover",           planned: 180, unplanned: 0   },
  { reason: "No Material",          planned: 0,   unplanned: 140 },
  { reason: "Operator Inefficiency",planned: 0,   unplanned: 95  },
  { reason: "Electrical",           planned: 0,   unplanned: 78  },
  { reason: "Quality Hold",         planned: 0,   unplanned: 60  },
  { reason: "Planned PM",           planned: 90,  unplanned: 0   },
  { reason: "Micro Stop",           planned: 0,   unplanned: 42  },
  { reason: "Break",                planned: 30,  unplanned: 0   },
].map((r) => ({ ...r, total: r.planned + r.unplanned }));

export const rejectionPareto = [
  { reason: "Under-weight",  qty: 412 },
  { reason: "Seal failure",  qty: 318 },
  { reason: "Over-weight",   qty: 240 },
  { reason: "Vision reject", qty: 198 },
  { reason: "Date code",     qty: 142 },
  { reason: "Shape defect",  qty: 96  },
  { reason: "Foreign matter",qty: 48  },
  { reason: "Other",         qty: 22  },
];

export const plantCompare = [
  { name: "Pune",      oee: 0.83, a: 0.88, p: 0.95, q: 0.99, mtbf: 5.2, output: 122000 },
  { name: "Indore",    oee: 0.71, a: 0.82, p: 0.87, q: 0.99, mtbf: 3.4, output: 64000  },
  { name: "Nashik",    oee: 0.82, a: 0.92, p: 0.91, q: 0.97, mtbf: 6.1, output: 84000  },
  { name: "Mumbai",    oee: 0.78, a: 0.85, p: 0.92, q: 0.97, mtbf: 4.8, output: 48000  },
  { name: "Bangalore", oee: 0.68, a: 0.81, p: 0.84, q: 0.99, mtbf: 3.1, output: 138000 },
];

/* ─────────── RECOMMENDATIONS ─────────── */
export interface Recommendation {
  id: string;
  category: RecCategory;
  priority: RecPriority;
  lineId: string;
  lineName: string;
  machine: string;
  title: string;
  body: string;
  triggers: { name: string; value: string; spec?: string; trend: number[] }[];
  impact: { units: number; inr: number };
  ageMin: number;
  rule: string;
}

const tr = (b: number) => trend(b, 12, 0.06);

export const RECOMMENDATIONS: Recommendation[] = [
  // Beverage
  { id: "REC-BV-001", category: "deviation_response", priority: "high", lineId: "bev1", lineName: "Beverage Line 1", machine: "Carbonator",
    title: "CO₂ vol 3.5 vs 3.8 spec — change CO₂ cylinder",
    body: "Carbonation dropping below recipe; cylinder pressure declining. Replace cylinder before next palette.",
    triggers: [
      { name: "CO₂ vol", value: "3.5 vol", spec: "3.6–4.0", trend: tr(3.6) },
      { name: "Cylinder pressure", value: "42 bar", spec: ">50 bar", trend: tr(45) },
    ],
    impact: { units: 320, inr: 2400 }, ageMin: 4,
    rule: "CO₂ vol < 3.6 for >2min AND cylinder pressure trending down >5%/hr → DEVIATION_RESPONSE/HIGH",
  },
  { id: "REC-BV-002", category: "process_parameter", priority: "med", lineId: "bev1", lineName: "Beverage Line 1", machine: "Filler",
    title: "Increase filler speed 52K → 58K bph",
    body: "CO₂ stable for 4 hrs and zero foam events — headroom to push throughput safely.",
    triggers: [
      { name: "CO₂ vol", value: "3.8 (stable 4h)", trend: tr(3.8) },
      { name: "Foam events", value: "0 /hr", trend: tr(0.5) },
    ],
    impact: { units: 1100, inr: 8200 }, ageMin: 12,
    rule: "CO₂ vol ±0.05 for >4h AND foam_events=0 → PROCESS_PARAMETER/MED",
  },
  { id: "REC-BV-003", category: "maintenance_forecast", priority: "med", lineId: "bev1", lineName: "Beverage Line 1", machine: "PHE Pasteuriser",
    title: "Tighten CIP frequency 7d → 5d",
    body: "Outlet temp drift and ∆P trend show fouling onset by day 5–6.",
    triggers: [
      { name: "Outlet temp", value: "73.8°C (drift -0.4)", trend: tr(74) },
      { name: "∆P", value: "0.34 bar (+0.06)", trend: tr(0.32) },
    ],
    impact: { units: 0, inr: 4200 }, ageMin: 38,
    rule: "Outlet drift > 0.3°C AND ∆P up > 15% over 7d → MAINTENANCE_FORECAST/MED",
  },
  { id: "REC-BV-004", category: "quality_optimisation", priority: "low", lineId: "bev1", lineName: "Beverage Line 1", machine: "Rotary Capper",
    title: "Recalibrate head 4 — torque Cpk 1.18",
    body: "Torque drift +1.5 Ncm on head 4. Check supplier batch and recalibrate.",
    triggers: [
      { name: "Torque H4", value: "16.0 Ncm", spec: "12-18", trend: tr(15) },
      { name: "Cpk", value: "1.18", spec: ">1.33", trend: tr(1.2) },
    ],
    impact: { units: 80, inr: 600 }, ageMin: 75,
    rule: "Cpk < 1.33 over rolling 1000 caps → QUALITY_OPTIMISATION/LOW",
  },
  { id: "REC-BV-005", category: "changeover_cleaning", priority: "low", lineId: "bev1", lineName: "Beverage Line 1", machine: "Line",
    title: "Cola → Lemon: full CIP 75 min + taste panel pre-release",
    body: "Recipe & flavour change: full CIP and pre-release sensory panel mandatory.",
    triggers: [{ name: "Next SKU", value: "BEV-LEM-300", trend: tr(1) }],
    impact: { units: 0, inr: 0 }, ageMin: 110,
    rule: "Next batch flavour ≠ current → CHANGEOVER_CLEANING/LOW",
  },

  // Cookie
  { id: "REC-CK-001", category: "deviation_response", priority: "high", lineId: "ck1", lineName: "Cookie Line 1", machine: "Tunnel Oven",
    title: "Z3 at 197°C vs 205°C — slow band to 92% until repair",
    body: "Element drawing +18% baseline current; Z3 not holding setpoint. Reduce band speed to 1.28 m/s.",
    triggers: [
      { name: "Z3 temp", value: "197°C", spec: "200-210", trend: tr(198) },
      { name: "Band speed", value: "1.4 m/s", trend: tr(1.4) },
      { name: "Element current", value: "8.2 A (+18%)", spec: "6-7", trend: tr(8) },
    ],
    impact: { units: 220, inr: 1650 }, ageMin: 2,
    rule: "Z3_temp < 200 for >3min AND element_current > 1.15× baseline → DEVIATION/HIGH",
  },
  { id: "REC-CK-002", category: "deviation_response", priority: "high", lineId: "ck1", lineName: "Cookie Line 1", machine: "Cooling Conveyor",
    title: "Cookie exit 38°C > 35°C — extend cooling, do NOT package",
    body: "Wrapping above 35°C will cause condensation in seal. Hold at infeed.",
    triggers: [
      { name: "Exit temp", value: "38°C", spec: "<35", trend: tr(37) },
      { name: "Belt speed", value: "0.42 m/s", trend: tr(0.42) },
    ],
    impact: { units: 480, inr: 3600 }, ageMin: 5,
    rule: "exit_temp > 35°C → DEVIATION/HIGH (auto-hold)",
  },
  { id: "REC-CK-003", category: "process_parameter", priority: "med", lineId: "ck1", lineName: "Cookie Line 1", machine: "Planetary Mixer",
    title: "Pre-chill flour to 14°C — dough at 22.4°C",
    body: "Dough temp at upper spec; chilled flour will avoid mixer override.",
    triggers: [
      { name: "Dough temp", value: "22.4°C", spec: "18-22", trend: tr(22) },
      { name: "Ambient", value: "27°C", trend: tr(27) },
    ],
    impact: { units: 0, inr: 1200 }, ageMin: 22,
    rule: "dough_temp ≥ 22 AND ambient > 25 → PROCESS_PARAMETER/MED",
  },
  { id: "REC-CK-004", category: "maintenance_forecast", priority: "med", lineId: "ck1", lineName: "Cookie Line 1", machine: "Tunnel Oven",
    title: "Replace Z3 element at 14:15 changeover",
    body: "Element drawing +18% current, indicating end of life.",
    triggers: [{ name: "Z3 element current", value: "8.2 A", trend: tr(8) }],
    impact: { units: 0, inr: 18000 }, ageMin: 40,
    rule: "element_current > 1.15× baseline for >24h → MAINTENANCE_FORECAST/MED",
  },
  { id: "REC-CK-005", category: "quality_optimisation", priority: "low", lineId: "ck1", lineName: "Cookie Line 1", machine: "Check Weigher",
    title: "Cpk 1.42 → 1.6+ achievable — moulder die inspection",
    body: "Pack weight variance correlates with moulder die wear. Inspect at next stop.",
    triggers: [{ name: "Cpk", value: "1.42", trend: tr(1.4) }],
    impact: { units: 200, inr: 1500 }, ageMin: 95,
    rule: "Cpk plateau < 1.6 over 7d → QUALITY_OPTIMISATION/LOW",
  },

  // Soap
  { id: "REC-SP-001", category: "deviation_response", priority: "high", lineId: "sp1", lineName: "Soap Line 1", machine: "Plodder",
    title: "Vacuum 11 mbar > spec — clean pump filter immediately",
    body: "Plodder vacuum out of spec; filter blockage suspected. Soft bars likely without action.",
    triggers: [
      { name: "Vacuum", value: "11 mbar", spec: "<10", trend: tr(10) },
      { name: "Screw torque", value: "82%", trend: tr(80) },
    ],
    impact: { units: 380, inr: 2900 }, ageMin: 1,
    rule: "vacuum > 10 mbar for >2min → DEVIATION/HIGH",
  },
  { id: "REC-SP-002", category: "process_parameter", priority: "med", lineId: "sp1", lineName: "Soap Line 1", machine: "Saponification Reactor",
    title: "Reduce reactor temp 92°C → 87°C — free alkali trending up",
    body: "Lower temp to keep free alkali below 0.1%. Recipe still in window.",
    triggers: [
      { name: "Reaction temp", value: "92°C", spec: "80-90", trend: tr(91) },
      { name: "Free alkali", value: "0.092%", spec: "<0.1", trend: tr(0.09) },
      { name: "NaOH dose", value: "+1.2%", trend: tr(1.2) },
    ],
    impact: { units: 0, inr: 2200 }, ageMin: 18,
    rule: "free_alkali > 0.085 AND temp ≥ 90 → PROCESS_PARAMETER/MED",
  },
  { id: "REC-SP-003", category: "maintenance_forecast", priority: "med", lineId: "sp1", lineName: "Soap Line 1", machine: "3-Roll Mill",
    title: "Reduce roll 2 speed -6% — surface 48°C nearing scorch",
    body: "Throughput holding; reduce speed to drop surface temp under 45°C.",
    triggers: [
      { name: "Roll 2 surface", value: "48°C", spec: "<45", trend: tr(47) },
      { name: "Throughput", value: "OK", trend: tr(1) },
    ],
    impact: { units: 0, inr: 800 }, ageMin: 12,
    rule: "roll_surface > 45 AND throughput stable → MAINTENANCE_FORECAST/MED",
  },
  { id: "REC-SP-004", category: "changeover_cleaning", priority: "low", lineId: "sp1", lineName: "Soap Line 1", machine: "Line",
    title: "Rose → Neem: 90 min full reactor + plodder clean",
    body: "Strong fragrance change; full CIP cycle and plodder strip required.",
    triggers: [{ name: "Next fragrance", value: "Neem", trend: tr(1) }],
    impact: { units: 0, inr: 0 }, ageMin: 130,
    rule: "fragrance change → CHANGEOVER_CLEANING/LOW",
  },

  // Masala
  { id: "REC-MS-001", category: "deviation_response", priority: "high", lineId: "ms1", lineName: "Masala Line 1", machine: "VFFS",
    title: "O₂ residual 3.2% > 3% — change N₂ cylinder",
    body: "Sub-spec inert atmosphere risks shelf-life claim. Swap cylinder now.",
    triggers: [
      { name: "O₂ residual", value: "3.2%", spec: "<3", trend: tr(3) },
      { name: "N₂ flow", value: "6.4 L/min", spec: "8-10", trend: tr(7) },
    ],
    impact: { units: 600, inr: 4500 }, ageMin: 8,
    rule: "O2_residual > 3 AND N2_flow < 7 → DEVIATION/HIGH",
  },
  { id: "REC-MS-002", category: "deviation_response", priority: "high", lineId: "ms1", lineName: "Masala Line 1", machine: "Pin Mill",
    title: "Mill exit 62°C — engage backup blower",
    body: "Exit temperature beyond cooling capacity; engage backup or cycle product.",
    triggers: [
      { name: "Exit temp", value: "62°C", spec: "<55", trend: tr(60) },
      { name: "Rotor speed", value: "5200 rpm", trend: tr(5200) },
    ],
    impact: { units: 280, inr: 2100 }, ageMin: 1,
    rule: "exit_temp > 55 AND blower_status=primary → DEVIATION/HIGH",
  },
  { id: "REC-MS-003", category: "process_parameter", priority: "med", lineId: "ms1", lineName: "Masala Line 1", machine: "Ribbon Blender",
    title: "Reduce blend time 28 → 22 min",
    body: "Homogeneity validated at 22 min for last 5 batches; saves 6 min/batch.",
    triggers: [
      { name: "Blend time", value: "28 min", trend: tr(28) },
      { name: "Paddle torque (steady)", value: "62%", trend: tr(62) },
    ],
    impact: { units: 240, inr: 1800 }, ageMin: 35,
    rule: "homogeneity stable at t<28 over 5 batches → PROCESS_PARAMETER/MED",
  },
  { id: "REC-MS-004", category: "changeover_cleaning", priority: "high", lineId: "ms1", lineName: "Masala Line 1", machine: "Line",
    title: "Sesame variant next: 40 min allergen wash + swab + QA",
    body: "Allergen flag on next SKU. Wet wash, lateral flow swab, QA sign-off mandatory.",
    triggers: [{ name: "Allergen flag", value: "Sesame", trend: tr(1) }],
    impact: { units: 0, inr: 0 }, ageMin: 50,
    rule: "next_sku.allergen ≠ current → CHANGEOVER_CLEANING/HIGH",
  },
  { id: "REC-MS-005", category: "quality_optimisation", priority: "low", lineId: "ms1", lineName: "Masala Line 1", machine: "Metal Detector",
    title: "MD challenge results drifting up — recalibrate sensitivity",
    body: "Test piece detection moving toward limit. Recalibrate at next break.",
    triggers: [{ name: "MD sensitivity", value: "drift +0.1mm", trend: tr(1.5) }],
    impact: { units: 0, inr: 600 }, ageMin: 120,
    rule: "MD challenge drift > 5% over 24h → QUALITY_OPTIMISATION/LOW",
  },

  // Juice
  { id: "REC-JC-001", category: "deviation_response", priority: "high", lineId: "jc1", lineName: "Juice Line 1", machine: "Cartridge Filter",
    title: "Filter ∆P 0.62 bar > 0.5 spec — replace cartridge now",
    body: "Filter saturation; turbidity will rise next. Replace cartridge.",
    triggers: [
      { name: "∆P", value: "0.62 bar", spec: "<0.5", trend: tr(0.6) },
      { name: "Turbidity", value: "1.4 NTU", trend: tr(1.4) },
    ],
    impact: { units: 520, inr: 3900 }, ageMin: 1,
    rule: "deltaP > 0.5 → DEVIATION/HIGH",
  },
  { id: "REC-JC-002", category: "deviation_response", priority: "high", lineId: "jc1", lineName: "Juice Line 1", machine: "Tetra Pak Filler",
    title: "H₂O₂ residual 0.45 ppm — raise tunnel temp +4°C",
    body: "Approaching 0.5 ppm regulatory limit. Increasing tunnel evap reduces carry-over.",
    triggers: [
      { name: "H₂O₂ residual", value: "0.45 ppm", spec: "<0.5", trend: tr(0.45) },
      { name: "Tunnel temp", value: "62°C", trend: tr(62) },
    ],
    impact: { units: 0, inr: 0 }, ageMin: 6,
    rule: "H2O2 > 0.4 ppm → DEVIATION/HIGH",
  },
  { id: "REC-JC-003", category: "process_parameter", priority: "med", lineId: "jc1", lineName: "Juice Line 1", machine: "UHT",
    title: "Pre-heat pulp to 65°C in buffer tank",
    body: "UHT inlet dropping 2°C; buffer pre-heat smooths outlet temperature.",
    triggers: [
      { name: "Buffer temp", value: "58°C", trend: tr(58) },
      { name: "UHT inlet", value: "67°C (-2)", trend: tr(67) },
    ],
    impact: { units: 0, inr: 800 }, ageMin: 28,
    rule: "UHT_inlet variance > ±2°C → PROCESS_PARAMETER/MED",
  },
  { id: "REC-JC-004", category: "maintenance_forecast", priority: "med", lineId: "jc1", lineName: "Juice Line 1", machine: "UHT",
    title: "Steam regulator inspection — 2 divert events this week",
    body: "Steam supply instability triggering diverts. Inspect regulator next PM.",
    triggers: [
      { name: "Divert events", value: "2 /wk", trend: tr(1) },
      { name: "Steam pressure", value: "8.4 bar (±0.6)", trend: tr(8.4) },
    ],
    impact: { units: 0, inr: 5500 }, ageMin: 90,
    rule: "divert_events ≥ 2 /wk → MAINTENANCE_FORECAST/MED",
  },
  { id: "REC-JC-005", category: "changeover_cleaning", priority: "low", lineId: "jc1", lineName: "Juice Line 1", machine: "Line",
    title: "Mango → Orange: full CIP 75 + SIP 90 = 165 min",
    body: "Different fruit; full CIP/SIP sequence required before next batch.",
    triggers: [{ name: "Next flavour", value: "Orange", trend: tr(1) }],
    impact: { units: 0, inr: 0 }, ageMin: 140,
    rule: "fruit change → CHANGEOVER_CLEANING/LOW",
  },
];

export const REC_CATEGORY_META: Record<RecCategory, { label: string; color: string; emoji: string }> = {
  process_parameter:    { label: "Process Parameter",    color: "var(--chart-1)", emoji: "🔵" },
  deviation_response:   { label: "Deviation Response",   color: "var(--status-down)", emoji: "🔴" },
  quality_optimisation: { label: "Quality Optimisation", color: "var(--status-running)", emoji: "🟢" },
  maintenance_forecast: { label: "Maintenance Forecast", color: "var(--status-warning)", emoji: "🟡" },
  changeover_cleaning:  { label: "Changeover & Cleaning",color: "var(--status-changeover)", emoji: "🟣" },
};
