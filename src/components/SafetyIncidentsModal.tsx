import { useMemo, useState } from "react";
import {
  Calendar,
  MapPin,
  AlertTriangle,
  X,
  FileImage,
  ClipboardCheck,
  CheckCircle2,
} from "lucide-react";
import { Modal, ModalHeader, ModalBody } from "@faclon-labs/design-sdk/Modal";
import { Button } from "@faclon-labs/design-sdk/Button";
import { IconButton } from "@faclon-labs/design-sdk/IconButton";
import { TextInput } from "@faclon-labs/design-sdk/TextInput";
import { TextArea } from "@faclon-labs/design-sdk/TextArea";
import { Badge, type BadgeColor } from "@faclon-labs/design-sdk/Badge";
import { Card } from "@faclon-labs/design-sdk/Card";
import { useToast } from "@faclon-labs/design-sdk/Toast";

export type IncidentCategory =
  | "violations"
  | "incidents"
  | "nearMiss"
  | "ppe"
  | "capa"
  | "permits";

export interface IncidentEvidence {
  src: string;
  caption?: string;
}

export interface IncidentRecord {
  id: string;
  title: string;
  severity: "low" | "med" | "high" | "critical";
  status: "open" | "closed" | "overdue" | "in-progress";
  date: string;
  location: string;
  reporter: string;
  body: string;
  evidence: IncidentEvidence[];
}

const SEV_BADGE: Record<IncidentRecord["severity"], BadgeColor> = {
  low: "Positive",
  med: "Notice",
  high: "Negative",
  critical: "Negative",
};

const EVIDENCE_BY_CATEGORY: Record<
  IncidentCategory,
  { images: { src: string; caption: string }[]; fallback: string }
> = {
  violations: {
    images: [
      {
        src: "/safety/violations-1.webp",
        caption: "CCTV grab · distance violation detected",
      },
      {
        src: "/safety/violations-2.jpg",
        caption: "Site review · safety boundary breach",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-violations/900/600",
  },
  incidents: {
    images: [
      {
        src: "/safety/incidents-1.webp",
        caption: "Incident scene · operator injured at machine",
      },
      {
        src: "/safety/incidents-2.jpg",
        caption: "Post-incident review photo",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-incidents/900/600",
  },
  nearMiss: {
    images: [
      {
        src: "/safety/near-miss-1.webp",
        caption: "Overhead camera · forklift + person proximity",
      },
      {
        src: "/safety/near-miss-2.webp",
        caption: "Near-miss area · post-event",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-near-miss/900/600",
  },
  ppe: {
    images: [
      {
        src: "/safety/ppe-1.webp",
        caption: "PPE detection · helmet / vest / gloves audit",
      },
      {
        src: "/safety/ppe-2.jpg",
        caption: "PPE non-compliance · field observation",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-ppe/900/600",
  },
  capa: {
    images: [
      {
        src: "/safety/violations-1.webp",
        caption: "Equipment condition flagged for CAPA",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-capa/900/600",
  },
  permits: {
    images: [
      {
        src: "/safety/violations-2.jpg",
        caption: "Permit area · controlled access in effect",
      },
    ],
    fallback: "https://picsum.photos/seed/safety-permits/900/600",
  },
};

interface Template {
  title: string;
  body: string;
  location: string;
  reporter: string;
  severity: IncidentRecord["severity"];
  status: IncidentRecord["status"];
}

const TEMPLATES: Record<
  IncidentCategory,
  { prefix: string; pool: Template[]; titleLabel: string }
> = {
  violations: {
    prefix: "V",
    titleLabel: "Violations · 30 days",
    pool: [
      { title: "PPE not worn at oven loading", body: "Operators observed without heat-resistant gloves at oven outlet.", location: "Masala Line 1 · Oven Z3", reporter: "EHS · A. Joshi", severity: "high", status: "in-progress" },
      { title: "Permit-to-work expired", body: "Hot-work permit continued past expiry without renewal.", location: "Utility · Roof access", reporter: "Supervisor · S. Patil", severity: "med", status: "open" },
      { title: "SOP breach · interlock bypass", body: "Guard interlock bypassed with tape during jam clear.", location: "Masala Line 2 · Cartoner", reporter: "Operator · R. Kumar", severity: "critical", status: "overdue" },
      { title: "Hairnet missing · packing aisle", body: "Two operators observed without hairnets during morning audit.", location: "Beverage Line 2 · Manual packing", reporter: "Supervisor · S. Patil", severity: "low", status: "closed" },
    ],
  },
  incidents: {
    prefix: "INC",
    titleLabel: "Incidents · 30 days",
    pool: [
      { title: "First-aid · cut while clearing jam", body: "Minor laceration on left index finger during sieve mesh change.", location: "Whole Spice Line · Sieve", reporter: "EHS · A. Joshi", severity: "med", status: "closed" },
      { title: "Recordable · slip on wet floor", body: "CIP overflow caused operator slip and ankle twist. 2 lost workdays.", location: "Masala Line 1 · Packing aisle", reporter: "EHS · A. Joshi", severity: "high", status: "in-progress" },
      { title: "Burn · steam line proximity", body: "Contact with unlagged section caused superficial forearm burn.", location: "Utility · Boiler bay", reporter: "Operator · S. Patil", severity: "high", status: "closed" },
    ],
  },
  nearMiss: {
    prefix: "NM",
    titleLabel: "Near-miss reports · 30 days",
    pool: [
      { title: "Forklift braked for pedestrian", body: "Driver braked hard to avoid pedestrian crossing without yielding.", location: "Warehouse · Aisle B", reporter: "Driver · J. Mehta", severity: "med", status: "closed" },
      { title: "Object dislodged from racking", body: "Carton fell from upper shelf into empty aisle during retrieval.", location: "Warehouse · Rack 14", reporter: "Operator · R. Kumar", severity: "low", status: "closed" },
    ],
  },
  ppe: {
    prefix: "PPE",
    titleLabel: "PPE non-compliance",
    pool: [
      { title: "Hairnet missing · packing", body: "Two packing operators without hairnets during morning audit.", location: "Masala Line 2 · Manual packing", reporter: "Supervisor · S. Patil", severity: "low", status: "closed" },
      { title: "Hearing protection missing", body: "Compressor noise survey 91 dBA; operators without earplugs.", location: "Utility · Compressor room", reporter: "EHS · A. Joshi", severity: "med", status: "open" },
    ],
  },
  capa: {
    prefix: "CAPA",
    titleLabel: "Open CAPA",
    pool: [
      { title: "Tunnel Oven Z3 element drift", body: "Element drift causing burnt L*. Replace + recalibrate thermal profile.", location: "Cookie Line · Oven Z3", reporter: "Owner · R. Kumar", severity: "high", status: "overdue" },
      { title: "Plodder vacuum stability", body: "Vacuum fluctuating ±0.2 bar; pump rebuild scheduled.", location: "Soap Line · Plodder", reporter: "Owner · S. Patil", severity: "med", status: "in-progress" },
    ],
  },
  permits: {
    prefix: "PERMIT",
    titleLabel: "Active Permits",
    pool: [
      { title: "Hot-work · boiler bay", body: "Steam line repair. Fire watch posted, extinguisher staged.", location: "Utility · Boiler bay", reporter: "Permit Officer · A. Joshi", severity: "high", status: "open" },
      { title: "Confined-space · syrup tank", body: "Atmosphere tested, standby outside, breathing equipment staged.", location: "Syrup tank · L4", reporter: "Permit Officer · A. Joshi", severity: "critical", status: "in-progress" },
    ],
  },
};

function dateOffset(baseISO: string, daysAgo: number, hour: number, minute: number) {
  const d = new Date(baseISO);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(hour, minute, 0, 0);
  return d.toISOString();
}

function generateRecords(category: IncidentCategory, count: number): IncidentRecord[] {
  const cfg = TEMPLATES[category];
  if (!cfg || count <= 0) return [];
  const ev = EVIDENCE_BY_CATEGORY[category];
  const base = "2026-05-14T00:00:00.000Z";
  const out: IncidentRecord[] = [];
  for (let i = 0; i < count; i++) {
    const t = cfg.pool[i % cfg.pool.length];
    const daysAgo = Math.floor((i * 1.7) % 30);
    const hour = 7 + ((i * 3) % 12);
    const minute = (i * 17) % 60;
    out.push({
      id: `${cfg.prefix}-2026-${String(100 + i).padStart(3, "0")}`,
      title: t.title,
      severity: t.severity,
      status: t.status,
      date: dateOffset(base, daysAgo, hour, minute),
      location: t.location,
      reporter: t.reporter,
      body: t.body,
      evidence: ev.images,
    });
  }
  return out;
}

export function SafetyIncidentsModal({
  category,
  count,
  open,
  onOpenChange,
}: {
  category: IncidentCategory | null;
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const records = useMemo(
    () => (category ? generateRecords(category, count) : []),
    [category, count],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<IncidentEvidence | null>(null);
  const [raisedCapas, setRaisedCapas] = useState<Record<string, string>>({});
  const [capaFormFor, setCapaFormFor] = useState<string | null>(null);
  const [capaOwner, setCapaOwner] = useState("R. Kumar");
  const [capaDue, setCapaDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [capaAction, setCapaAction] = useState("");
  const toast = useToast();

  if (!category) return null;
  const cfg = TEMPLATES[category];
  const canRaiseCapa =
    category === "violations" ||
    category === "incidents" ||
    category === "nearMiss" ||
    category === "ppe";
  const fallbackSrc = EVIDENCE_BY_CATEGORY[category].fallback;
  const swapToFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallback === "1") return;
    img.dataset.fallback = "1";
    img.src = fallbackSrc;
  };
  const active = records.find((r) => r.id === activeId) ?? records[0];

  const closeAll = () => {
    setActiveId(null);
    setLightbox(null);
    onOpenChange(false);
  };

  return (
    <Modal
      isOpen={open}
      onClose={closeAll}
      size="Large"
      hasBodyPadding={false}
      header={
        <ModalHeader
          title={cfg.titleLabel}
          subtitle={`${records.length} records`}
          onClose={closeAll}
        />
      }
    >
      <ModalBody>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "280px 1fr",
            height: "70vh",
          }}
        >
          <div
            style={{
              borderRight: "var(--fds-border-subtle)",
              overflowY: "auto",
            }}
          >
            {records.map((r) => {
              const isActive = active?.id === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => {
                    setActiveId(r.id);
                    setLightbox(null);
                    setCapaFormFor(null);
                    setCapaAction("");
                  }}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "var(--spacing-04) var(--spacing-05)",
                    borderBottom: "var(--fds-border-subtle)",
                    background: isActive
                      ? "var(--background-brand-secondary)"
                      : "transparent",
                    border: 0,
                    cursor: "pointer",
                  }}
                >
                  <div
                    className="global-d-flex"
                    style={{
                      justifyContent: "space-between",
                      gap: "var(--spacing-03)",
                      marginBottom: "var(--spacing-02)",
                    }}
                  >
                    <span
                      className="BodyXSmallRegular"
                      style={{
                        color: "var(--text-gray-tertiary)",
                        fontFamily: "monospace",
                      }}
                    >
                      {r.id}
                    </span>
                    <Badge
                      color={SEV_BADGE[r.severity]}
                      emphasis="Subtle"
                      size="Small"
                      label={r.severity}
                    />
                  </div>
                  <div
                    className="BodySmallSemibold"
                    style={{ lineHeight: 1.3 }}
                  >
                    {r.title}
                  </div>
                  <div
                    className="BodyXSmallRegular"
                    style={{
                      color: "var(--text-gray-tertiary)",
                      marginTop: "var(--spacing-02)",
                    }}
                  >
                    {r.location}
                  </div>
                  <div
                    className="BodyXSmallRegular"
                    style={{
                      color: "var(--text-gray-tertiary)",
                      fontFamily: "monospace",
                    }}
                  >
                    {fmtDate(r.date)}
                  </div>
                </button>
              );
            })}
            {records.length === 0 && (
              <div
                className="BodySmallRegular"
                style={{
                  padding: "var(--spacing-07)",
                  textAlign: "center",
                  color: "var(--text-gray-tertiary)",
                }}
              >
                No records.
              </div>
            )}
          </div>

          {active ? (
            <div
              style={{
                overflowY: "auto",
                padding: "var(--spacing-05)",
              }}
            >
              <div style={{ marginBottom: "var(--spacing-03)" }}>
                <div
                  className="BodyXSmallRegular"
                  style={{
                    color: "var(--text-gray-tertiary)",
                    fontFamily: "monospace",
                  }}
                >
                  {active.id}
                </div>
                <div
                  className="HeadingSmallSemibold"
                  style={{ marginTop: 2 }}
                >
                  {active.title}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "var(--spacing-03)",
                  marginBottom: "var(--spacing-04)",
                }}
              >
                <Meta
                  icon={<Calendar size={14} />}
                  label="Date"
                  value={fmtDate(active.date)}
                />
                <Meta
                  icon={<MapPin size={14} />}
                  label="Location"
                  value={active.location}
                />
              </div>

              <p
                className="BodyMediumRegular"
                style={{
                  borderLeft: "2px solid var(--border-gray-default)",
                  paddingLeft: "var(--spacing-03)",
                  fontStyle: "italic",
                  color: "var(--text-gray-secondary)",
                }}
              >
                {active.body}
              </p>

              {canRaiseCapa && (
                <div style={{ marginTop: "var(--spacing-04)" }}>
                  {raisedCapas[active.id] ? (
                    <div
                      className="global-d-flex"
                      style={{
                        alignItems: "center",
                        gap: "var(--spacing-03)",
                        padding: "var(--spacing-03) var(--spacing-04)",
                        borderRadius: "var(--global-border-radius-medium)",
                        background: "var(--background-positive-secondary)",
                        color: "var(--text-positive-default)",
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span className="BodySmallRegular">
                        CAPA{" "}
                        <span className="BodySmallSemibold">
                          {raisedCapas[active.id]}
                        </span>{" "}
                        raised against this record
                      </span>
                    </div>
                  ) : capaFormFor === active.id ? (
                    <Card elevation="None" padding="spacing.4">
                      <div
                        className="global-d-flex"
                        style={{
                          alignItems: "center",
                          gap: "var(--spacing-02)",
                          marginBottom: "var(--spacing-03)",
                          color: "var(--text-gray-tertiary)",
                        }}
                      >
                        <ClipboardCheck size={14} />
                        <span
                          className="BodyXSmallMedium"
                          style={{
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                          }}
                        >
                          Raise CAPA
                        </span>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: "var(--spacing-03)",
                          marginBottom: "var(--spacing-03)",
                        }}
                      >
                        <TextInput
                          label="Owner"
                          value={capaOwner}
                          onChange={(meta) => setCapaOwner(meta.value)}
                        />
                        <TextInput
                          label="Due date"
                          type="text"
                          value={capaDue}
                          onChange={(meta) => setCapaDue(meta.value)}
                        />
                      </div>
                      <TextArea
                        label="Action plan"
                        value={capaAction}
                        onChange={(meta) => setCapaAction(meta.value)}
                        placeholder={`Corrective + preventive actions for: ${active.title}`}
                      />
                      <div
                        className="global-d-flex"
                        style={{
                          justifyContent: "flex-end",
                          gap: "var(--spacing-02)",
                          marginTop: "var(--spacing-03)",
                        }}
                      >
                        <Button
                          label="Cancel"
                          variant="Secondary"
                          color="Neutral"
                          size="Small"
                          onClick={() => {
                            setCapaFormFor(null);
                            setCapaAction("");
                          }}
                        />
                        <Button
                          label="Create CAPA"
                          variant="Primary"
                          color="Primary"
                          size="Small"
                          onClick={() => {
                            if (!capaOwner.trim()) {
                              toast.show({
                                color: "Negative",
                                content: "Owner required",
                              });
                              return;
                            }
                            if (!capaAction.trim()) {
                              toast.show({
                                color: "Negative",
                                content: "Action plan required",
                              });
                              return;
                            }
                            const capaId = `CAPA-${
                              2300 + Math.floor(Math.random() * 700)
                            }`;
                            setRaisedCapas((prev) => ({
                              ...prev,
                              [active.id]: capaId,
                            }));
                            setCapaFormFor(null);
                            setCapaAction("");
                            toast.show({
                              color: "Positive",
                              content: `${capaId} raised · owner ${capaOwner} · due ${capaDue}`,
                            });
                          }}
                        />
                      </div>
                    </Card>
                  ) : (
                    <Button
                      label="Raise CAPA against this record"
                      variant="Secondary"
                      color="Neutral"
                      size="Small"
                      leadingIcon={<ClipboardCheck size={14} />}
                      onClick={() => setCapaFormFor(active.id)}
                    />
                  )}
                </div>
              )}

              <div style={{ marginTop: "var(--spacing-05)" }}>
                <div
                  className="global-d-flex"
                  style={{
                    alignItems: "center",
                    gap: "var(--spacing-02)",
                    marginBottom: "var(--spacing-02)",
                    color: "var(--text-gray-tertiary)",
                  }}
                >
                  <FileImage size={14} />
                  <span
                    className="BodyXSmallMedium"
                    style={{
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                    }}
                  >
                    Evidence
                  </span>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                    gap: "var(--spacing-03)",
                  }}
                >
                  {active.evidence.map((ev, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLightbox(ev)}
                      style={{
                        background: "var(--background-surface-intense)",
                        border: "var(--fds-border-default)",
                        borderRadius: "var(--global-border-radius-medium)",
                        overflow: "hidden",
                        cursor: "pointer",
                        padding: 0,
                        textAlign: "left",
                      }}
                    >
                      <div
                        style={{
                          aspectRatio: "4 / 3",
                          background: "var(--background-surface-subtle)",
                          overflow: "hidden",
                        }}
                      >
                        <img
                          src={ev.src}
                          alt={ev.caption ?? `evidence ${i + 1}`}
                          loading="lazy"
                          onError={swapToFallback}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                      </div>
                      {ev.caption && (
                        <div
                          className="BodyXSmallRegular"
                          style={{
                            padding:
                              "var(--spacing-02) var(--spacing-03)",
                            color: "var(--text-gray-tertiary)",
                            lineHeight: 1.3,
                          }}
                        >
                          {ev.caption}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div
              className="global-d-flex"
              style={{
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-gray-tertiary)",
                gap: "var(--spacing-02)",
              }}
            >
              <AlertTriangle size={16} />
              No records in scope
            </div>
          )}
        </div>

        {lightbox && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 600,
              background: "var(--background-overlay-default)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "var(--spacing-07)",
            }}
            onClick={() => setLightbox(null)}
          >
            <div
              style={{
                position: "absolute",
                top: "var(--spacing-05)",
                right: "var(--spacing-05)",
              }}
            >
              <IconButton
                icon={<X size={16} />}
                size="Medium"
                emphasis="Intense"
                isHighlighted
                accessibilityLabel="Close"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox(null);
                }}
              />
            </div>
            <div
              style={{ maxWidth: "80rem", width: "100%" }}
              onClick={(e) => e.stopPropagation()}
            >
              <Card elevation="None" padding="spacing.0">
                <img
                  src={lightbox.src}
                  alt={lightbox.caption ?? ""}
                  onError={swapToFallback}
                  style={{
                    width: "100%",
                    maxHeight: "80vh",
                    objectFit: "contain",
                    background: "var(--background-surface-subtle)",
                  }}
                />
                {lightbox.caption && (
                  <div
                    className="BodyXSmallRegular"
                    style={{
                      padding: "var(--spacing-03) var(--spacing-04)",
                      borderTop: "var(--fds-border-subtle)",
                      color: "var(--text-gray-tertiary)",
                    }}
                  >
                    {lightbox.caption}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}

function Meta({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div>
      <div
        className="global-d-flex"
        style={{
          alignItems: "center",
          gap: "var(--spacing-02)",
          color: "var(--text-gray-tertiary)",
        }}
      >
        {icon}
        <span
          className="BodyXSmallMedium"
          style={{
            textTransform: "uppercase",
            letterSpacing: "0.1em",
          }}
        >
          {label}
        </span>
      </div>
      <div className="BodySmallSemibold" style={{ marginTop: 2 }}>
        {value}
      </div>
    </div>
  );
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
