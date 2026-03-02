// function App() {

//   return (
//     <>
//       <div>
//         <h1 className='text-red-500'>Vite + React</h1>
//        </div>
//     </>
//   )
// }

// export default App
// Frontend/app/src/App.tsx
import { useState, useEffect, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface DashStats {
  totalDue: number; totalCollected: number; totalPending: number;
  totalSalaries: number; netPosition: number;
  feeBreakdown: { paid: number; unpaid: number; partial: number; late: number };
  activeStudents: number; activeTeachers: number;
  outstandingFees: OutstandingFee[];
}
interface OutstandingFee { name: string; roll_number: number; class: number; section: string; outstanding: number; status: string; month: number; year: number; }
interface Student { student_id: number; roll_number: number; name: string; parent_phone: string; section_id: number; fees_status: boolean; academic_status: string; admission_date: string; class?: number; section?: string; father_name?: string; }
interface Teacher { teacher_id: number; name: string; designation: string; joining_date: string; status: string; phone?: string; email?: string; salary: number; subjects?: string[]; sections?: string[]; }
interface Section { section_id: number; class: number; section: string; class_teacher_id?: number; class_teacher_name?: string; student_count: number; }
interface FeeRecord { fee_id: number; student_id: number; student_name: string; roll_number: number; class: number; section: string; month: number; year: number; amount_due: number; amount_paid: number; status: string; receipt_number?: string; }
interface FeeStructure { structure_id: number; class: number; monthly_fee: number; admission_fee: number; annual_fee: number; }
interface SalaryRecord { salary_id: number; teacher_id: number; teacher_name: string; designation: string; month: number; year: number; base_salary: number; deductions: number; advance: number; net_salary: number; status: string; }
interface Parent { parent_id: number; father_name: string; phone: string; whatsapp?: string; address?: string; children?: any[]; }

// ─── API Helper ───────────────────────────────────────────────────────────────
const BASE = "http://localhost:5000/api";
async function api(path: string, method = "GET", body?: any) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ─── Format helpers ───────────────────────────────────────────────────────────
const fmt = (n: number) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(n);
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const statusColor = (s: string) => ({ Paid: "#22c55e", Unpaid: "#ef4444", Partial: "#f59e0b", Late: "#f97316", Active: "#22c55e", Resigned: "#ef4444", Left: "#ef4444", Passed: "#3b82f6", Present: "#22c55e", Absent: "#ef4444" }[s] ?? "#6b7280");

// ─── Pill ─────────────────────────────────────────────────────────────────────
const Pill = ({ label }: { label: string }) => (
  <span style={{ background: statusColor(label) + "22", color: statusColor(label), border: `1px solid ${statusColor(label)}44`, borderRadius: 20, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>{label}</span>
);

// ─── Mini Bar Chart ───────────────────────────────────────────────────────────
const MiniBar = ({ items }: { items: { label: string; value: number; color: string }[] }) => {
  const max = Math.max(...items.map(i => i.value), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 80, marginTop: 8 }}>
      {items.map(i => (
        <div key={i.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 10, color: "#94a3b8" }}>{i.value}</span>
          <div style={{ width: "100%", height: (i.value / max) * 60, background: i.color, borderRadius: "4px 4px 0 0", minHeight: 4 }} />
          <span style={{ fontSize: 10, color: "#94a3b8" }}>{i.label}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ title, value, sub, accent }: { title: string; value: string | number; sub?: string; accent: string }) => (
  <div style={{ background: "#1e293b", borderRadius: 12, padding: "20px 24px", borderLeft: `4px solid ${accent}`, minWidth: 180 }}>
    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>{title}</div>
    <div style={{ color: "#f1f5f9", fontSize: 22, fontWeight: 700 }}>{value}</div>
    {sub && <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>{sub}</div>}
  </div>
);

// ─── Modal ────────────────────────────────────────────────────────────────────
const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) => (
  <div style={{ position: "fixed", inset: 0, background: "#00000099", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
    <div style={{ background: "#1e293b", borderRadius: 16, padding: 32, minWidth: 440, maxWidth: 620, maxHeight: "80vh", overflowY: "auto", position: "relative" }} onClick={e => e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 18 }}>{title}</h3>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "#94a3b8", fontSize: 22, cursor: "pointer" }}>×</button>
      </div>
      {children}
    </div>
  </div>
);

// ─── Form Field ───────────────────────────────────────────────────────────────
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div style={{ marginBottom: 16 }}>
    <label style={{ color: "#94a3b8", fontSize: 12, display: "block", marginBottom: 6 }}>{label}</label>
    {children}
  </div>
);
const Input = ({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px", color: "#f1f5f9", fontSize: 14, boxSizing: "border-box", ...props.style }} />
);
const Select = ({ ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px", color: "#f1f5f9", fontSize: 14, ...props.style }} />
);
const Btn = ({ children, onClick, variant = "primary", small }: { children: React.ReactNode; onClick?: () => void; variant?: "primary" | "danger" | "ghost" | "success"; small?: boolean }) => {
  const colors = { primary: "#3b82f6", danger: "#ef4444", ghost: "#334155", success: "#22c55e" };
  return (
    <button onClick={onClick} style={{ background: colors[variant], color: "#fff", border: "none", borderRadius: 8, padding: small ? "5px 12px" : "9px 20px", fontSize: small ? 12 : 14, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
      {children}
    </button>
  );
};

// ─── Table ────────────────────────────────────────────────────────────────────
const Table = ({ cols, rows }: { cols: string[]; rows: React.ReactNode[][] }) => (
  <div style={{ overflowX: "auto" }}>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
      <thead>
        <tr>{cols.map(c => <th key={c} style={{ padding: "10px 14px", textAlign: "left", color: "#64748b", fontWeight: 600, borderBottom: "1px solid #1e293b", whiteSpace: "nowrap" }}>{c}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} style={{ borderBottom: "1px solid #1e293b" }}>
            {row.map((cell, j) => <td key={j} style={{ padding: "10px 14px", color: "#cbd5e1", verticalAlign: "middle" }}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
    {rows.length === 0 && <div style={{ textAlign: "center", padding: 40, color: "#475569" }}>No records found</div>}
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════
function DashboardView() {
  const [stats, setStats] = useState<DashStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api("/dashboard/stats").then(setStats).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ color: "#94a3b8", textAlign: "center", paddingTop: 80 }}>Loading dashboard…</div>;
  if (!stats) return <div style={{ color: "#ef4444" }}>Failed to load dashboard.</div>;

  const { feeBreakdown: fb } = stats;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* KPI Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 16 }}>
        <StatCard title="Fees Collected" value={fmt(stats.totalCollected)} sub="This month" accent="#22c55e" />
        <StatCard title="Fees Pending" value={fmt(stats.totalPending)} sub="This month" accent="#ef4444" />
        <StatCard title="Salaries" value={fmt(stats.totalSalaries)} sub="This month" accent="#f59e0b" />
        <StatCard title="Net Position" value={fmt(stats.netPosition)} sub="Collected – Salaries" accent={stats.netPosition >= 0 ? "#22c55e" : "#ef4444"} />
        <StatCard title="Active Students" value={stats.activeStudents} accent="#3b82f6" />
        <StatCard title="Active Staff" value={stats.activeTeachers} accent="#8b5cf6" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Fee Status Chart */}
        <div style={{ background: "#1e293b", borderRadius: 12, padding: 24 }}>
          <div style={{ color: "#f1f5f9", fontWeight: 600, marginBottom: 4 }}>Fee Status This Month</div>
          <MiniBar items={[
            { label: "Paid", value: fb.paid, color: "#22c55e" },
            { label: "Unpaid", value: fb.unpaid, color: "#ef4444" },
            { label: "Partial", value: fb.partial, color: "#f59e0b" },
            { label: "Late", value: fb.late, color: "#f97316" },
          ]} />
        </div>

        {/* Progress bar */}
        <div style={{ background: "#1e293b", borderRadius: 12, padding: 24 }}>
          <div style={{ color: "#f1f5f9", fontWeight: 600, marginBottom: 16 }}>Collection Progress</div>
          {stats.totalDue > 0 && (() => {
            const pct = Math.min(100, (stats.totalCollected / stats.totalDue) * 100);
            return (
              <>
                <div style={{ fontSize: 28, fontWeight: 700, color: "#22c55e" }}>{pct.toFixed(1)}%</div>
                <div style={{ background: "#0f172a", borderRadius: 8, height: 12, marginTop: 12 }}>
                  <div style={{ width: `${pct}%`, background: "linear-gradient(90deg,#22c55e,#16a34a)", borderRadius: 8, height: "100%", transition: "width .5s" }} />
                </div>
                <div style={{ color: "#64748b", fontSize: 12, marginTop: 8 }}>{fmt(stats.totalCollected)} of {fmt(stats.totalDue)}</div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Outstanding Fees Table */}
      <div style={{ background: "#1e293b", borderRadius: 12, padding: 24 }}>
        <div style={{ color: "#f1f5f9", fontWeight: 600, marginBottom: 16 }}>Outstanding Fees</div>
        <Table
          cols={["Student", "Roll#", "Class", "Month", "Outstanding", "Status"]}
          rows={stats.outstandingFees.map(r => [
            r.name, r.roll_number, `${r.class}-${r.section}`,
            `${months[r.month - 1]} ${r.year}`, fmt(r.outstanding), <Pill label={r.status} />
          ])}
        />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: STUDENTS
// ═══════════════════════════════════════════════════════════════════════════════
// Replace your StudentsView function in App.tsx with this

function StudentsView({ sections }: { sections: Section[] }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editStudent, setEditStudent] = useState<Partial<Student>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const qs = filterSection ? `?section_id=${filterSection}` : "";
    setLoading(true);
    api(`/students${qs}`)
      .then(setStudents)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [filterSection]);

  useEffect(() => { load(); }, [load]);

  const filtered = students.filter(s =>
    (!search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      String(s.roll_number).includes(search)) &&
    (!filterStatus || s.academic_status === filterStatus)
  );

  const openAdd = () => {
    setError(null);
    setEditStudent({});
    setShowModal(true);
  };

  const openEdit = (s: Student) => {
    setError(null);
    // Only keep fields that map to real DB columns — strip joined fields
    setEditStudent({
      student_id: s.student_id,
      roll_number: s.roll_number,
      name: s.name,
      parent_phone: s.parent_phone,
      section_id: s.section_id,
      fees_status: s.fees_status,
      admission_date: s.admission_date,
      academic_status: s.academic_status,
    });
    setShowModal(true);
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      if (editStudent.student_id) {
        // Build payload with only real student columns (no class, section, father_name etc.)
        const { student_id, ...fields } = editStudent;
        await api(`/students/${student_id}`, "PUT", fields);
      } else {
        await api("/students", "POST", editStudent);
      }
      setShowModal(false);
      setEditStudent({});
      load(); // only reload on success
    } catch (e: any) {
      setError(e.message ?? "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Delete this student?")) return;
    try {
      await api(`/students/${id}`, "DELETE");
      load();
    } catch (e: any) {
      alert("Delete failed: " + e.message);
    }
  };

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
        <Input
          placeholder="Search name / roll..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: 220 }}
        />
        <Select value={filterSection} onChange={e => setFilterSection(e.target.value)} style={{ width: 160 }}>
          <option value="">All Sections</option>
          {sections.map(s => (
            <option key={s.section_id} value={s.section_id}>{s.class}-{s.section}</option>
          ))}
        </Select>
        <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 140 }}>
          <option value="">All Status</option>
          <option>Active</option>
          <option>Left</option>
          <option>Passed</option>
        </Select>
        <div style={{ marginLeft: "auto" }}>
          <Btn onClick={openAdd}>+ Add Student</Btn>
        </div>
      </div>

      {loading ? (
        <div style={{ color: "#94a3b8" }}>Loading…</div>
      ) : (
        <Table
          cols={["Roll#", "Name", "Class", "Father", "Phone", "Status", "Fees", "Actions"]}
          rows={filtered.map(s => [
            s.roll_number,
            s.name,
            s.class ? `${s.class}-${s.section}` : "–",
            s.father_name ?? "–",
            s.parent_phone,
            <Pill label={s.academic_status} />,
            <Pill label={s.fees_status ? "Paid" : "Unpaid"} />,
            <div style={{ display: "flex", gap: 6 }}>
              <Btn small variant="ghost" onClick={() => openEdit(s)}>Edit</Btn>
              <Btn small variant="danger" onClick={() => del(s.student_id)}>Del</Btn>
            </div>
          ])}
        />
      )}

      {showModal && (
        <Modal
          title={editStudent.student_id ? "Edit Student" : "Add Student"}
          onClose={() => { setShowModal(false); setEditStudent({}); setError(null); }}
        >
          {/* Error banner inside modal */}
          {error && (
            <div style={{
              background: "#ef444422", border: "1px solid #ef4444",
              borderRadius: 8, padding: "10px 14px",
              color: "#fca5a5", fontSize: 13, marginBottom: 16
            }}>
              ⚠ {error}
            </div>
          )}

          <Field label="Full Name">
            <Input
              value={editStudent.name ?? ""}
              onChange={e => setEditStudent(p => ({ ...p, name: e.target.value }))}
            />
          </Field>

          <Field label="Roll Number">
            <Input
              type="number"
              value={editStudent.roll_number ?? ""}
              onChange={e => setEditStudent(p => ({ ...p, roll_number: +e.target.value }))}
            />
          </Field>

          <Field label="Section">
            <Select
              value={editStudent.section_id ?? ""}
              onChange={e => setEditStudent(p => ({ ...p, section_id: +e.target.value }))}
            >
              <option value="">Select section</option>
              {sections.map(s => (
                <option key={s.section_id} value={s.section_id}>{s.class}-{s.section}</option>
              ))}
            </Select>
          </Field>

          <Field label="Parent Phone">
            <Input
              value={editStudent.parent_phone ?? ""}
              onChange={e => setEditStudent(p => ({ ...p, parent_phone: e.target.value }))}
            />
          </Field>

          <Field label="Admission Date">
            <Input
              type="date"
              value={editStudent.admission_date?.split("T")[0] ?? ""}
              onChange={e => setEditStudent(p => ({ ...p, admission_date: e.target.value }))}
            />
          </Field>

          <Field label="Academic Status">
            <Select
              value={editStudent.academic_status ?? "Active"}
              onChange={e => setEditStudent(p => ({ ...p, academic_status: e.target.value }))}
            >
              <option>Active</option>
              <option>Left</option>
              <option>Passed</option>
            </Select>
          </Field>

          <Field label="Fees Status">
            <Select
              value={editStudent.fees_status ? "true" : "false"}
              onChange={e => setEditStudent(p => ({ ...p, fees_status: e.target.value === "true" }))}
            >
              <option value="false">Unpaid</option>
              <option value="true">Paid</option>
            </Select>
          </Field>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
            <Btn
              variant="ghost"
              onClick={() => { setShowModal(false); setEditStudent({}); setError(null); }}
            >
              Cancel
            </Btn>
            <Btn onClick={save}>
              {saving ? "Saving…" : "Save"}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: TEACHERS
// ═══════════════════════════════════════════════════════════════════════════════
// Replace TeachersView in App.tsx with this

function TeachersView() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTeacher, setEditTeacher] = useState<Partial<Teacher>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    api("/teachers")
      .then(setTeachers)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = teachers.filter(t =>
    !search || t.name.toLowerCase().includes(search.toLowerCase())
  );

  const openAdd = () => {
    setError(null);
    setEditTeacher({});
    setShowModal(true);
  };

  const openEdit = (t: Teacher) => {
    setError(null);
    // Only pick real DB columns — strip subjects[], sections[] and any other joined fields
    setEditTeacher({
      teacher_id:   t.teacher_id,
      name:         t.name,
      designation:  t.designation,
      phone:        t.phone,
      email:        t.email,
      salary:       t.salary,
      joining_date: t.joining_date,
      status:       t.status,
    });
    setShowModal(true);
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      if (editTeacher.teacher_id) {
        // Exclude teacher_id from the payload — it goes in the URL only
        const { teacher_id, ...fields } = editTeacher;
        await api(`/teachers/${teacher_id}`, "PUT", fields);
      } else {
        await api("/teachers", "POST", editTeacher);
      }
      setShowModal(false);
      setEditTeacher({});
      load(); // only reload on success
    } catch (e: any) {
      setError(e.message ?? "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Delete this staff member?")) return;
    try {
      await api(`/teachers/${id}`, "DELETE");
      load();
    } catch (e: any) {
      alert("Delete failed: " + e.message);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 20, alignItems: "center" }}>
        <Input
          placeholder="Search name…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: 220 }}
        />
        <div style={{ marginLeft: "auto" }}>
          <Btn onClick={openAdd}>+ Add Staff</Btn>
        </div>
      </div>

      {loading ? (
        <div style={{ color: "#94a3b8" }}>Loading…</div>
      ) : (
        <Table
          cols={["Name", "Designation", "Phone", "Subjects", "Salary", "Joining", "Status", "Actions"]}
          rows={filtered.map(t => [
            t.name,
            t.designation,
            t.phone ?? "–",
            (t.subjects ?? []).join(", ") || "–",
            fmt(t.salary),
            t.joining_date ? new Date(t.joining_date).toLocaleDateString("en-PK") : "–",
            <Pill label={t.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <Btn small variant="ghost" onClick={() => openEdit(t)}>Edit</Btn>
              <Btn small variant="danger" onClick={() => del(t.teacher_id)}>Del</Btn>
            </div>
          ])}
        />
      )}

      {showModal && (
        <Modal
          title={editTeacher.teacher_id ? "Edit Staff" : "Add Staff"}
          onClose={() => { setShowModal(false); setEditTeacher({}); setError(null); }}
        >
          {/* Error banner */}
          {error && (
            <div style={{
              background: "#ef444422", border: "1px solid #ef4444",
              borderRadius: 8, padding: "10px 14px",
              color: "#fca5a5", fontSize: 13, marginBottom: 16
            }}>
              ⚠ {error}
            </div>
          )}

          <Field label="Full Name">
            <Input
              value={editTeacher.name ?? ""}
              onChange={e => setEditTeacher(p => ({ ...p, name: e.target.value }))}
            />
          </Field>

          <Field label="Designation">
            <Select
              value={editTeacher.designation ?? "Teacher"}
              onChange={e => setEditTeacher(p => ({ ...p, designation: e.target.value }))}
            >
              <option>Teacher</option>
              <option>Admin</option>
              <option>Super Admin</option>
            </Select>
          </Field>

          <Field label="Phone">
            <Input
              value={editTeacher.phone ?? ""}
              onChange={e => setEditTeacher(p => ({ ...p, phone: e.target.value }))}
            />
          </Field>

          <Field label="Email">
            <Input
              type="email"
              value={editTeacher.email ?? ""}
              onChange={e => setEditTeacher(p => ({ ...p, email: e.target.value }))}
            />
          </Field>

          <Field label="Monthly Salary">
            <Input
              type="number"
              value={editTeacher.salary ?? ""}
              onChange={e => setEditTeacher(p => ({ ...p, salary: +e.target.value }))}
            />
          </Field>

          <Field label="Joining Date">
            <Input
              type="date"
              value={editTeacher.joining_date?.split("T")[0] ?? ""}
              onChange={e => setEditTeacher(p => ({ ...p, joining_date: e.target.value }))}
            />
          </Field>

          <Field label="Status">
            <Select
              value={editTeacher.status ?? "Active"}
              onChange={e => setEditTeacher(p => ({ ...p, status: e.target.value }))}
            >
              <option>Active</option>
              <option>Resigned</option>
            </Select>
          </Field>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
            <Btn
              variant="ghost"
              onClick={() => { setShowModal(false); setEditTeacher({}); setError(null); }}
            >
              Cancel
            </Btn>
            <Btn onClick={save}>
              {saving ? "Saving…" : "Save"}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: SECTIONS
// ═══════════════════════════════════════════════════════════════════════════════
// Replace SectionsView in App.tsx with this

function SectionsView({ sections, teachers, onRefresh }: { sections: Section[]; teachers: Teacher[]; onRefresh: () => void }) {
  const [showModal, setShowModal] = useState(false);
  const [editSection, setEditSection] = useState<Partial<Section>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openAdd = () => {
    setError(null);
    setEditSection({});
    setShowModal(true);
  };

  const openEdit = (s: Section) => {
    setError(null);
    // Only pick real DB columns — strip class_teacher_name and student_count
    setEditSection({
      section_id:        s.section_id,
      class:             s.class,
      section:           s.section,
      class_teacher_id:  s.class_teacher_id,
    });
    setShowModal(true);
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      if (editSection.section_id) {
        const { section_id, ...fields } = editSection;
        await api(`/sections/${section_id}`, "PUT", fields);
      } else {
        await api("/sections", "POST", editSection);
      }
      setShowModal(false);
      setEditSection({});
      onRefresh(); // only refresh on success
    } catch (e: any) {
      setError(e.message ?? "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Delete this section?")) return;
    try {
      await api(`/sections/${id}`, "DELETE");
      onRefresh();
    } catch (e: any) {
      alert("Delete failed: " + e.message);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 20 }}>
        <Btn onClick={openAdd}>+ Add Section</Btn>
      </div>

      <Table
        cols={["Class", "Section", "Class Teacher", "Students", "Actions"]}
        rows={sections.map(s => [
          s.class,
          s.section,
          s.class_teacher_name ?? "–",
          s.student_count,
          <div style={{ display: "flex", gap: 6 }}>
            <Btn small variant="ghost" onClick={() => openEdit(s)}>Edit</Btn>
            <Btn small variant="danger" onClick={() => del(s.section_id)}>Del</Btn>
          </div>
        ])}
      />

      {showModal && (
        <Modal
          title={editSection.section_id ? "Edit Section" : "Add Section"}
          onClose={() => { setShowModal(false); setEditSection({}); setError(null); }}
        >
          {/* Error banner */}
          {error && (
            <div style={{
              background: "#ef444422", border: "1px solid #ef4444",
              borderRadius: 8, padding: "10px 14px",
              color: "#fca5a5", fontSize: 13, marginBottom: 16
            }}>
              ⚠ {error}
            </div>
          )}

          <Field label="Class (number)">
            <Input
              type="number"
              value={editSection.class ?? ""}
              onChange={e => setEditSection(p => ({ ...p, class: +e.target.value }))}
            />
          </Field>

          <Field label="Section (A-Z)">
            <Input
              maxLength={1}
              value={editSection.section ?? ""}
              onChange={e => setEditSection(p => ({ ...p, section: e.target.value.toUpperCase() }))}
            />
          </Field>

          <Field label="Class Teacher">
            <Select
              value={editSection.class_teacher_id ?? ""}
              onChange={e => setEditSection(p => ({ ...p, class_teacher_id: +e.target.value || undefined }))}
            >
              <option value="">None</option>
              {teachers.filter(t => t.status === "Active").map(t => (
                <option key={t.teacher_id} value={t.teacher_id}>{t.name}</option>
              ))}
            </Select>
          </Field>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
            <Btn
              variant="ghost"
              onClick={() => { setShowModal(false); setEditSection({}); setError(null); }}
            >
              Cancel
            </Btn>
            <Btn onClick={save}>
              {saving ? "Saving…" : "Save"}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: FEES
// ═══════════════════════════════════════════════════════════════════════════════
function FeesView({ sections }: { sections: Section[] }) {
  const [tab, setTab] = useState<"records" | "structure" | "concessions">("records");
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [structure, setStructure] = useState<FeeStructure[]>([]);
  const [filterMonth, setFilterMonth] = useState(new Date().getMonth() + 1);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterStatus, setFilterStatus] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [loading, setLoading] = useState(false);
  const [payModal, setPayModal] = useState<FeeRecord | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [receiptNo, setReceiptNo] = useState("");

  const loadRecords = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ month: String(filterMonth), year: String(filterYear), ...(filterStatus && { status: filterStatus }), ...(filterSection && { section_id: filterSection }) });
    api(`/fees/records?${qs}`).then(setRecords).finally(() => setLoading(false));
  }, [filterMonth, filterYear, filterStatus, filterSection]);

  useEffect(() => { if (tab === "records") loadRecords(); }, [tab, loadRecords]);
  useEffect(() => { if (tab === "structure") api("/fees/structure").then(setStructure); }, [tab]);

  const generateFees = async () => {
    await api("/fees/generate", "POST", { month: filterMonth, year: filterYear });
    loadRecords();
  };

  const savePay = async () => {
    if (!payModal) return;
    const paid = parseFloat(payAmount);
    const status = paid >= payModal.amount_due ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
    await api(`/fees/records/${payModal.fee_id}`, "PUT", { amount_paid: paid, status, receipt_number: receiptNo });
    setPayModal(null); loadRecords();
  };

  const TabBtn = ({ id, label }: { id: typeof tab; label: string }) => (
    <button onClick={() => setTab(id)} style={{ padding: "8px 20px", background: tab === id ? "#3b82f6" : "#1e293b", color: tab === id ? "#fff" : "#94a3b8", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 13 }}>{label}</button>
  );

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <TabBtn id="records" label="Fee Records" />
        <TabBtn id="structure" label="Fee Structure" />
        <TabBtn id="concessions" label="Concessions" />
      </div>

      {tab === "records" && (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
            <Select value={filterMonth} onChange={e => setFilterMonth(+e.target.value)} style={{ width: 120 }}>
              {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </Select>
            <Select value={filterYear} onChange={e => setFilterYear(+e.target.value)} style={{ width: 100 }}>
              {[2024, 2025, 2026].map(y => <option key={y}>{y}</option>)}
            </Select>
            <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 120 }}>
              <option value="">All Status</option>
              <option>Paid</option><option>Unpaid</option><option>Partial</option><option>Late</option>
            </Select>
            <Select value={filterSection} onChange={e => setFilterSection(e.target.value)} style={{ width: 140 }}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.section_id} value={s.section_id}>{s.class}-{s.section}</option>)}
            </Select>
            <Btn variant="ghost" onClick={loadRecords}>Filter</Btn>
            <Btn variant="success" onClick={generateFees}>Generate Fees</Btn>
          </div>

          {loading ? <div style={{ color: "#94a3b8" }}>Loading…</div> : (
            <Table
              cols={["Roll#", "Student", "Class", "Amount Due", "Amount Paid", "Status", "Receipt", "Action"]}
              rows={records.map(r => [
                r.roll_number, r.student_name, `${r.class}-${r.section}`,
                fmt(r.amount_due), fmt(r.amount_paid),
                <Pill label={r.status} />,
                r.receipt_number ?? "–",
                r.status !== "Paid" && (
                  <Btn small onClick={() => { setPayModal(r); setPayAmount(String(r.amount_due - r.amount_paid)); setReceiptNo(""); }}>Collect</Btn>
                )
              ])}
            />
          )}

          {payModal && (
            <Modal title="Collect Fee" onClose={() => setPayModal(null)}>
              <div style={{ color: "#94a3b8", marginBottom: 16 }}>Student: <strong style={{ color: "#f1f5f9" }}>{payModal.student_name}</strong></div>
              <div style={{ color: "#94a3b8", marginBottom: 20 }}>Due: <strong style={{ color: "#ef4444" }}>{fmt(payModal.amount_due - payModal.amount_paid)}</strong></div>
              <Field label="Amount to Collect"><Input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} /></Field>
              <Field label="Receipt Number"><Input value={receiptNo} onChange={e => setReceiptNo(e.target.value)} placeholder="REC-XXX" /></Field>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <Btn variant="ghost" onClick={() => setPayModal(null)}>Cancel</Btn>
                <Btn variant="success" onClick={savePay}>Confirm Payment</Btn>
              </div>
            </Modal>
          )}
        </>
      )}

      {tab === "structure" && (
        <div>
          <Table
            cols={["Class", "Monthly Fee", "Admission Fee", "Annual Fee", "Actions"]}
            rows={structure.map(s => [
              `Class ${s.class}`, fmt(s.monthly_fee), fmt(s.admission_fee), fmt(s.annual_fee),
              <Btn small variant="ghost" onClick={() => {
                const monthly = prompt("Monthly fee:", String(s.monthly_fee));
                const admission = prompt("Admission fee:", String(s.admission_fee));
                const annual = prompt("Annual fee:", String(s.annual_fee));
                if (monthly && admission && annual) {
                  api("/fees/structure", "POST", { class: s.class, monthly_fee: +monthly, admission_fee: +admission, annual_fee: +annual })
                    .then(() => api("/fees/structure").then(setStructure));
                }
              }}>Edit</Btn>
            ])}
          />
          <div style={{ marginTop: 20 }}>
            <Btn onClick={async () => {
              const cls = prompt("Class number:");
              const monthly = prompt("Monthly fee:");
              const admission = prompt("Admission fee:");
              const annual = prompt("Annual fee:");
              if (cls && monthly && admission && annual) {
                await api("/fees/structure", "POST", { class: +cls, monthly_fee: +monthly, admission_fee: +admission, annual_fee: +annual });
                api("/fees/structure").then(setStructure);
              }
            }}>+ Add Class Fee</Btn>
          </div>
        </div>
      )}

      {tab === "concessions" && <ConcessionsView />}
    </div>
  );
}

// Replace ConcessionsView in App.tsx with this

// ── Types needed (add to your interfaces if not already present) ──────────────
interface StudentSearchResult {
  student_id: number;
  name: string;
  roll_number: number;
  class: number;
  section: string;
  section_id: number;
  monthly_fee: number;
  existing_discount: number;
}

interface ConcessionRecord {
  concession_id: number;
  student_id: number;
  student_name: string;
  class: number;
  section: string;
  discount_pct: number;
  reason: string | null;
  created_at: string;
  monthly_fee: number;
  discounted_fee: number;
}

// ── Component ─────────────────────────────────────────────────────────────────
function ConcessionsView() {
  const [concessions, setConcessions] = useState<ConcessionRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Search state
  const [searchName, setSearchName] = useState("");
  const [searchResults, setSearchResults] = useState<StudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchResult | null>(null);

  // Form state
  const [discountPct, setDiscountPct] = useState("");
  const [reason, setReason] = useState("");

  // Error / result feedback
  const [error, setError] = useState<string | null>(null);        // validation / api error
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadConcessions = () =>
    api("/fees/concessions").then(setConcessions).catch(() => {});

  useEffect(() => { loadConcessions(); }, []);

  // Debounced student name search
  useEffect(() => {
    if (searchName.trim().length < 2) { setSearchResults([]); return; }
    const t = setTimeout(() => {
      setSearching(true);
      api(`/fees/students/search?name=${encodeURIComponent(searchName)}`)
        .then(setSearchResults)
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
  }, [searchName]);

  const openModal = () => {
    setError(null);
    setSuccessMsg(null);
    setSearchName("");
    setSearchResults([]);
    setSelectedStudent(null);
    setDiscountPct("");
    setReason("");
    setShowModal(true);
  };

  const selectStudent = (s: StudentSearchResult) => {
    setSelectedStudent(s);
    setSearchName(s.name);
    setSearchResults([]);
    // Pre-fill existing discount if any
    if (s.existing_discount > 0) setDiscountPct(String(s.existing_discount));
  };

  const previewFee = () => {
    if (!selectedStudent || !discountPct) return null;
    const pct = parseFloat(discountPct);
    if (isNaN(pct) || pct < 0 || pct > 100) return null;
    return (selectedStudent.monthly_fee * (1 - pct / 100)).toFixed(2);
  };

  const save = async () => {
    setError(null);
    setSuccessMsg(null);

    // Client-side validation
    if (!selectedStudent) {
      setError("Please search for and select a student first.");
      return;
    }
    const pct = parseFloat(discountPct);
    if (isNaN(pct) || pct <= 0 || pct > 100) {
      setError("Discount must be a number between 1 and 100.");
      return;
    }

    setSaving(true);
    try {
      const result = await api("/fees/concessions", "POST", {
        student_id:   selectedStudent.student_id,
        section_id:   selectedStudent.section_id,
        discount_pct: pct,
        reason:       reason || null,
      });

      // Show success summary
      setSuccessMsg(
        `✓ Concession saved for ${result.student_name} ` +
        `(Class ${result.class}-${result.section}). ` +
        `Fee: PKR ${result.original_fee.toLocaleString()} → ` +
        `PKR ${result.discounted_fee.toLocaleString()} (${pct}% off). ` +
        `All unpaid records updated.`
      );

      // Reset form but keep modal open to show the success message
      setSelectedStudent(null);
      setSearchName("");
      setDiscountPct("");
      setReason("");
      loadConcessions();
    } catch (e: any) {
      // 422 = student not in section; 500 = server error
      setError(e.message ?? "Failed to save concession. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const preview = previewFee();

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <Btn onClick={openModal}>+ Add Concession</Btn>
      </div>

      {/* Concessions table */}
      <Table
        cols={["Student", "Class", "Original Fee", "Discount", "Discounted Fee", "Reason", "Date"]}
        rows={concessions.map(c => [
          c.student_name,
          `${c.class}-${c.section}`,
          c.monthly_fee != null ? `PKR ${parseFloat(String(c.monthly_fee)).toLocaleString()}` : "–",
          <span style={{ color: "#22c55e", fontWeight: 600 }}>{c.discount_pct}%</span>,
          <span style={{ color: "#3b82f6", fontWeight: 600 }}>
            PKR {parseFloat(String(c.discounted_fee)).toLocaleString()}
          </span>,
          c.reason ?? "–",
          new Date(c.created_at).toLocaleDateString("en-PK"),
        ])}
      />

      {showModal && (
        <Modal
          title="Add / Update Concession"
          onClose={() => { setShowModal(false); setError(null); setSuccessMsg(null); }}
        >
          {/* Success banner */}
          {successMsg && (
            <div style={{
              background: "#22c55e22", border: "1px solid #22c55e",
              borderRadius: 8, padding: "12px 14px",
              color: "#86efac", fontSize: 13, marginBottom: 16, lineHeight: 1.6,
            }}>
              {successMsg}
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div style={{
              background: "#ef444422", border: "1px solid #ef4444",
              borderRadius: 8, padding: "12px 14px",
              color: "#fca5a5", fontSize: 13, marginBottom: 16, lineHeight: 1.6,
            }}>
              ⚠ {error}
            </div>
          )}

          {/* Student name search */}
          <Field label="Search Student by Name">
            <div style={{ position: "relative" }}>
              <Input
                placeholder="Type at least 2 characters…"
                value={searchName}
                onChange={e => {
                  setSearchName(e.target.value);
                  setSelectedStudent(null); // clear selection when typing again
                  setError(null);
                }}
              />
              {searching && (
                <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>Searching…</div>
              )}
              {/* Dropdown results */}
              {searchResults.length > 0 && (
                <div style={{
                  position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50,
                  background: "#0f172a", border: "1px solid #334155",
                  borderRadius: 8, marginTop: 4, maxHeight: 200, overflowY: "auto",
                }}>
                  {searchResults.map(s => (
                    <div
                      key={s.student_id}
                      onClick={() => selectStudent(s)}
                      style={{
                        padding: "10px 14px", cursor: "pointer", fontSize: 13,
                        borderBottom: "1px solid #1e293b", color: "#cbd5e1",
                        display: "flex", justifyContent: "space-between", alignItems: "center",
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = "#1e293b")}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                    >
                      <span>
                        <strong style={{ color: "#f1f5f9" }}>{s.name}</strong>
                        <span style={{ color: "#64748b" }}> — Roll #{s.roll_number}</span>
                      </span>
                      <span style={{ color: "#64748b", fontSize: 11 }}>
                        Class {s.class}-{s.section}
                        {s.existing_discount > 0 && (
                          <span style={{ color: "#f59e0b", marginLeft: 6 }}>
                            (has {s.existing_discount}% discount)
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>

          {/* Selected student card */}
          {selectedStudent && (
            <div style={{
              background: "#0f172a", border: "1px solid #3b82f644",
              borderRadius: 8, padding: "12px 16px", marginBottom: 16,
              display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <div>
                <div style={{ color: "#f1f5f9", fontWeight: 600 }}>{selectedStudent.name}</div>
                <div style={{ color: "#64748b", fontSize: 12, marginTop: 2 }}>
                  Class {selectedStudent.class}-{selectedStudent.section} · Roll #{selectedStudent.roll_number}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ color: "#94a3b8", fontSize: 12 }}>Monthly Fee</div>
                <div style={{ color: "#f1f5f9", fontWeight: 600 }}>
                  PKR {selectedStudent.monthly_fee.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          <Field label="Discount %">
            <Input
              type="number"
              min="1"
              max="100"
              placeholder="e.g. 25"
              value={discountPct}
              onChange={e => { setDiscountPct(e.target.value); setError(null); }}
            />
          </Field>

          {/* Live fee preview */}
          {preview && selectedStudent && (
            <div style={{
              background: "#0f172a", border: "1px solid #22c55e44",
              borderRadius: 8, padding: "12px 16px", marginBottom: 16,
              display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <span style={{ color: "#94a3b8", fontSize: 13 }}>Fee after discount</span>
              <div style={{ textAlign: "right" }}>
                <span style={{ color: "#64748b", fontSize: 12, textDecoration: "line-through", marginRight: 8 }}>
                  PKR {selectedStudent.monthly_fee.toLocaleString()}
                </span>
                <span style={{ color: "#22c55e", fontWeight: 700, fontSize: 16 }}>
                  PKR {parseFloat(preview).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          <Field label="Reason (optional)">
            <Input
              placeholder="e.g. Sibling discount, Financial aid…"
              value={reason}
              onChange={e => setReason(e.target.value)}
            />
          </Field>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
            <Btn
              variant="ghost"
              onClick={() => { setShowModal(false); setError(null); setSuccessMsg(null); }}
            >
              Close
            </Btn>
            <Btn onClick={save}>
              {saving ? "Saving…" : "Save Concession"}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: SALARIES
// ═══════════════════════════════════════════════════════════════════════════════
function SalariesView() {
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api(`/salaries?month=${month}&year=${year}`).then(setRecords).finally(() => setLoading(false));
  }, [month, year]);

  useEffect(() => { load(); }, [load]);

  const generate = async () => {
    await api("/salaries/generate", "POST", { month, year }); load();
  };

  const markPaid = async (id: number, data: any) => {
    await api(`/salaries/${id}`, "PUT", { ...data, status: "Paid", payment_date: new Date().toISOString().split("T")[0] });
    load();
  };

  const total = records.reduce((s, r) => s + parseFloat(String(r.net_salary)), 0);
  const paid = records.filter(r => r.status === "Paid").reduce((s, r) => s + parseFloat(String(r.net_salary)), 0);

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <Select value={month} onChange={e => setMonth(+e.target.value)} style={{ width: 120 }}>
          {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </Select>
        <Select value={year} onChange={e => setYear(+e.target.value)} style={{ width: 100 }}>
          {[2024, 2025, 2026].map(y => <option key={y}>{y}</option>)}
        </Select>
        <Btn variant="ghost" onClick={load}>Load</Btn>
        <Btn variant="success" onClick={generate}>Generate</Btn>
        <div style={{ marginLeft: "auto", color: "#94a3b8", fontSize: 13 }}>
          Paid: <strong style={{ color: "#22c55e" }}>{fmt(paid)}</strong> / Total: <strong style={{ color: "#f1f5f9" }}>{fmt(total)}</strong>
        </div>
      </div>

      {loading ? <div style={{ color: "#94a3b8" }}>Loading…</div> : (
        <Table
          cols={["Teacher", "Designation", "Base", "Deductions", "Advance", "Net", "Status", "Action"]}
          rows={records.map(r => [
            r.teacher_name, r.designation,
            fmt(r.base_salary), fmt(r.deductions), fmt(r.advance), fmt(r.net_salary),
            <Pill label={r.status} />,
            r.status === "Pending" && <Btn small variant="success" onClick={() => markPaid(r.salary_id, r)}>Mark Paid</Btn>
          ])}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: PARENTS
// ═══════════════════════════════════════════════════════════════════════════════
// Replace ParentsView in App.tsx with this

// Replace ParentsView in App.tsx with this

function ParentsView() {
  const [parents, setParents] = useState<Parent[]>([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editParent, setEditParent] = useState<Partial<Parent>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // WhatsApp connection state
  const [waStatus, setWaStatus] = useState<"initialising"|"qr_ready"|"ready"|"disconnected">("initialising");
  const [qrBase64, setQrBase64] = useState<string | null>(null);

  // Per-row notify state
  const [notifyState, setNotifyState] = useState<Record<number, "idle"|"sending"|"sent"|"error">>({});
  const [notifyMsg,   setNotifyMsg]   = useState<Record<number, string>>({});

  // Poll WhatsApp status every 3 seconds until ready
  useEffect(() => {
    const poll = async () => {
      try {
        const data = await api("/whatsapp/status");
        setWaStatus(data.status);
        setQrBase64(data.qrBase64 ?? null);
      } catch (_) {}
    };
    poll();
    const interval = setInterval(() => {
      if (waStatus === "ready") return; // stop polling once connected
      poll();
    }, 3000);
    return () => clearInterval(interval);
  }, [waStatus]);

  const load = () => {
    setLoading(true);
    api("/parents")
      .then(setParents)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = parents.filter(p =>
    !search ||
    p.father_name.toLowerCase().includes(search.toLowerCase()) ||
    p.phone.includes(search)
  );

  const hasOutstandingDues = (p: Parent) =>
    (p.children ?? []).some((c: any) => c.fees_status === false);

  const openAdd = () => { setError(null); setEditParent({}); setShowModal(true); };
  const openEdit = (p: Parent) => {
    setError(null);
    setEditParent({ parent_id: p.parent_id, father_name: p.father_name, phone: p.phone, whatsapp: p.whatsapp, address: p.address });
    setShowModal(true);
  };

  const save = async () => {
    setError(null); setSaving(true);
    try {
      if (editParent.parent_id) {
        const { parent_id, ...fields } = editParent;
        await api(`/parents/${parent_id}`, "PUT", fields);
      } else {
        await api("/parents", "POST", editParent);
      }
      setShowModal(false); setEditParent({}); load();
    } catch (e: any) {
      setError(e.message ?? "Failed to save.");
    } finally { setSaving(false); }
  };

  const sendNotification = async (parentId: number) => {
    setNotifyState(s => ({ ...s, [parentId]: "sending" }));
    setNotifyMsg(s => ({ ...s, [parentId]: "" }));
    try {
      const result = await api(`/parents/${parentId}/notify`, "POST");
      setNotifyState(s => ({ ...s, [parentId]: "sent" }));
      setNotifyMsg(s => ({
        ...s,
        [parentId]: `✓ Sent for ${result.dues_notified} due(s)`,
      }));
      setTimeout(() => setNotifyState(s => ({ ...s, [parentId]: "idle" })), 5000);
    } catch (e: any) {
      setNotifyState(s => ({ ...s, [parentId]: "error" }));
      setNotifyMsg(s => ({ ...s, [parentId]: e.message ?? "Failed" }));
      setTimeout(() => setNotifyState(s => ({ ...s, [parentId]: "idle" })), 7000);
    }
  };

  // ── WhatsApp status banner ────────────────────────────────────────────────
  const WaBanner = () => {
    const cfg: Record<string, { bg: string; border: string; color: string; text: string }> = {
      initialising: { bg:"#1e293b", border:"#334155", color:"#94a3b8", text:"⏳ WhatsApp client is initialising…" },
      qr_ready:     { bg:"#422006", border:"#f59e0b", color:"#fde68a", text:"📱 Scan the QR code below with WhatsApp to connect (one-time only)" },
      ready:        { bg:"#052e16", border:"#22c55e", color:"#86efac", text:"✅ WhatsApp connected — messages can be sent" },
      disconnected: { bg:"#450a0a", border:"#ef4444", color:"#fca5a5", text:"❌ WhatsApp disconnected — reconnecting…" },
    };
    const c = cfg[waStatus] ?? cfg.initialising;
    return (
      <div style={{ background:c.bg, border:`1px solid ${c.border}`, borderRadius:10,
        padding:"12px 16px", marginBottom:20, display:"flex", alignItems:"flex-start",
        gap:16, flexWrap:"wrap" }}>
        <div style={{ color:c.color, fontSize:13, fontWeight:500, flex:1 }}>{c.text}</div>

        {/* QR code image */}
        {waStatus === "qr_ready" && qrBase64 && (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8 }}>
            <img src={qrBase64} alt="WhatsApp QR" style={{ width:160, height:160, borderRadius:8, border:"2px solid #f59e0b" }}/>
            <span style={{ color:"#fde68a", fontSize:11 }}>Open WhatsApp → ⋮ → Linked Devices → Link a Device</span>
          </div>
        )}
      </div>
    );
  };

  // ── Notify button (only shown when outstanding dues exist) ────────────────
  const NotifyBtn = ({ p }: { p: Parent }) => {
    if (!hasOutstandingDues(p)) return null;

    const state  = notifyState[p.parent_id] ?? "idle";
    const msg    = notifyMsg[p.parent_id]   ?? "";
    const isWaReady = waStatus === "ready";

    const btnBg: Record<string, string> = {
      idle:    isWaReady ? "#16a34a" : "#334155",
      sending: "#15803d",
      sent:    "#166534",
      error:   "#b91c1c",
    };
    const btnLabel: Record<string, string> = {
      idle:    isWaReady ? "📲 Notify" : "📲 Notify (connect WA first)",
      sending: "Sending…",
      sent:    "✓ Sent",
      error:   "✗ Failed",
    };

    return (
      <div style={{ display:"flex", flexDirection:"column", gap:3 }}>
        <button
          disabled={state === "sending" || !isWaReady}
          onClick={() => sendNotification(p.parent_id)}
          title={!isWaReady ? "Scan the QR code above to connect WhatsApp first" : "Send WhatsApp fee reminder"}
          style={{
            background: btnBg[state],
            color:"#fff", border:"none", borderRadius:8,
            padding:"5px 10px", fontSize:11, fontWeight:600,
            cursor: (state === "sending" || !isWaReady) ? "not-allowed" : "pointer",
            whiteSpace:"nowrap", opacity: !isWaReady ? 0.6 : 1,
          }}
        >
          {btnLabel[state]}
        </button>
        {msg && (
          <span style={{ fontSize:10, color: state==="error" ? "#fca5a5" : "#86efac", maxWidth:160, lineHeight:1.3 }}>
            {msg}
          </span>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* WhatsApp connection banner — always visible */}
      <WaBanner />

      <div style={{ display:"flex", gap:12, marginBottom:20, alignItems:"center" }}>
        <Input placeholder="Search name/phone…" value={search} onChange={e=>setSearch(e.target.value)} style={{width:240}}/>
        <div style={{marginLeft:"auto"}}><Btn onClick={openAdd}>+ Add Parent</Btn></div>
      </div>

      {loading ? <div style={{color:"#94a3b8"}}>Loading…</div> : (
        <Table
          cols={["Father Name","Phone","WhatsApp","Children & Dues","Actions"]}
          rows={filtered.map(p => {
            const children   = p.children ?? [];
            const unpaidKids = children.filter((c:any) => c.fees_status === false);
            return [
              p.father_name,
              p.phone,
              p.whatsapp
                ? <a href={`https://wa.me/${(p.whatsapp).replace(/\D/g,'')}`}
                     target="_blank" rel="noreferrer"
                     style={{color:"#22c55e",textDecoration:"none"}}>{p.whatsapp}</a>
                : <span style={{color:"#475569"}}>–</span>,

              <div style={{display:"flex",flexDirection:"column",gap:3}}>
                {children.length === 0 && <span style={{color:"#475569"}}>–</span>}
                {children.map((c:any) => (
                  <span key={c.student_id} style={{fontSize:12}}>
                    {c.name}
                    <span style={{color:"#64748b"}}> ({c.class}-{c.section})</span>
                    {" — "}
                    <Pill label={c.fees_status ? "Paid" : "Unpaid"}/>
                  </span>
                ))}
                {unpaidKids.length > 0 && (
                  <span style={{color:"#ef4444",fontSize:11,marginTop:2}}>
                    ⚠ {unpaidKids.length} unpaid
                  </span>
                )}
              </div>,

              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                <Btn small variant="ghost" onClick={() => openEdit(p)}>Edit</Btn>
                <NotifyBtn p={p}/>
              </div>,
            ];
          })}
        />
      )}

      {showModal && (
        <Modal
          title={editParent.parent_id ? "Edit Parent" : "Add Parent"}
          onClose={()=>{ setShowModal(false); setEditParent({}); setError(null); }}
        >
          {error && (
            <div style={{background:"#ef444422",border:"1px solid #ef4444",borderRadius:8,
              padding:"10px 14px",color:"#fca5a5",fontSize:13,marginBottom:16}}>
              ⚠ {error}
            </div>
          )}
          <Field label="Father / Guardian Name">
            <Input value={editParent.father_name??""} onChange={e=>setEditParent(p=>({...p,father_name:e.target.value}))}/>
          </Field>
          <Field label="Phone">
            <Input value={editParent.phone??""} onChange={e=>setEditParent(p=>({...p,phone:e.target.value}))}/>
          </Field>
          <Field label="WhatsApp Number">
            <Input
              value={editParent.whatsapp??""}
              onChange={e=>setEditParent(p=>({...p,whatsapp:e.target.value}))}
              placeholder="e.g. 03011234567"
            />
          </Field>
          <Field label="Address">
            <Input value={editParent.address??""} onChange={e=>setEditParent(p=>({...p,address:e.target.value}))}/>
          </Field>
          <div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:8}}>
            <Btn variant="ghost" onClick={()=>{ setShowModal(false); setEditParent({}); setError(null); }}>Cancel</Btn>
            <Btn onClick={save}>{saving ? "Saving…" : "Save"}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
// ═══════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════════════════════
type NavSection = "dashboard" | "students" | "teachers" | "sections" | "fees" | "salaries" | "parents";

const NAV: { id: NavSection; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "📊" },
  { id: "students", label: "Students", icon: "🎓" },
  { id: "teachers", label: "Staff", icon: "👨‍🏫" },
  { id: "sections", label: "Sections", icon: "🏫" },
  { id: "fees", label: "Fees", icon: "💰" },
  { id: "salaries", label: "Payroll", icon: "💼" },
  { id: "parents", label: "Parents", icon: "👪" },
];

export default function App() {
  const [active, setActive] = useState<NavSection>("dashboard");
  const [sections, setSections] = useState<Section[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const loadSections = () => api("/sections").then(setSections);
  const loadTeachers = () => api("/teachers").then(setTeachers);

  useEffect(() => { loadSections(); loadTeachers(); }, []);

  const titles: Record<NavSection, string> = {
    dashboard: "Finance Dashboard", students: "Student Management",
    teachers: "Staff Management", sections: "Class & Sections",
    fees: "Fee Management", salaries: "Payroll & Salaries", parents: "Parent Management"
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0f172a", fontFamily: "'Inter', 'Segoe UI', sans-serif", overflow: "hidden" }}>
      {/* Sidebar */}
      <div style={{ width: 220, background: "#1e293b", display: "flex", flexDirection: "column", flexShrink: 0, borderRight: "1px solid #334155" }}>
        <div style={{ padding: "28px 20px 20px", borderBottom: "1px solid #334155" }}>
          <div style={{ color: "#3b82f6", fontWeight: 800, fontSize: 18 }}>🏫 SchoolMS</div>
          <div style={{ color: "#475569", fontSize: 11, marginTop: 4 }}>School Management System</div>
        </div>
        <nav style={{ flex: 1, padding: 12, display: "flex", flexDirection: "column", gap: 4 }}>
          {NAV.map(n => (
            <button key={n.id} onClick={() => setActive(n.id)} style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 14px", borderRadius: 8, border: "none", cursor: "pointer",
              background: active === n.id ? "#3b82f620" : "transparent",
              color: active === n.id ? "#3b82f6" : "#94a3b8",
              fontWeight: active === n.id ? 700 : 400,
              fontSize: 14, textAlign: "left", transition: "all .15s"
            }}>
              <span style={{ fontSize: 16 }}>{n.icon}</span> {n.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: "16px 20px", borderTop: "1px solid #334155", color: "#334155", fontSize: 11 }}>
          Super Admin • 2025
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Header */}
        <div style={{ padding: "20px 32px", borderBottom: "1px solid #1e293b", background: "#0f172a", flexShrink: 0 }}>
          <h2 style={{ margin: 0, color: "#f1f5f9", fontSize: 22, fontWeight: 700 }}>{titles[active]}</h2>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "28px 32px" }}>
          {active === "dashboard" && <DashboardView />}
          {active === "students" && <StudentsView sections={sections} />}
          {active === "teachers" && <TeachersView />}
          {active === "sections" && <SectionsView sections={sections} teachers={teachers} onRefresh={() => { loadSections(); loadTeachers(); }} />}
          {active === "fees" && <FeesView sections={sections} />}
          {active === "salaries" && <SalariesView />}
          {active === "parents" && <ParentsView />}
        </div>
      </div>
    </div>
  );
}