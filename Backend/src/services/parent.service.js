// src/services/parent.service.js
import pool from '../db/index.js';
import { sendFeeReminder } from './whatsapp.service.js';

const PARENT_COLUMNS = new Set(['father_name', 'phone', 'whatsapp', 'address']);

const MONTH_LABELS = [
  '', 'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

export const getAllParents = async () => {
  const result = await pool.query(`
    SELECT p.*,
      JSON_AGG(JSON_BUILD_OBJECT(
        'student_id',  s.student_id,
        'name',        s.name,
        'roll_number', s.roll_number,
        'class',       sec.class,
        'section',     sec.section,
        'fees_status', s.fees_status
      )) FILTER (WHERE s.student_id IS NOT NULL) AS children
    FROM parents p
    LEFT JOIN student_parents sp ON sp.parent_id   = p.parent_id
    LEFT JOIN students s         ON s.student_id   = sp.student_id
    LEFT JOIN sections sec       ON sec.section_id = s.section_id
    GROUP BY p.parent_id
    ORDER BY p.father_name
  `);
  return result.rows;
};

export const createParent = async (data) => {
  const { father_name, phone, whatsapp, address } = data;
  const result = await pool.query(
    `INSERT INTO parents (father_name, phone, whatsapp, address) VALUES ($1,$2,$3,$4) RETURNING *`,
    [father_name, phone, whatsapp ?? null, address ?? null]
  );
  return result.rows[0];
};

export const updateParent = async (id, rawData) => {
  const data = Object.fromEntries(
    Object.entries(rawData).filter(([k]) => PARENT_COLUMNS.has(k))
  );
  if (!Object.keys(data).length) throw new Error('No valid fields to update');

  const fields = Object.keys(data).map((k, i) => `${k} = $${i + 2}`).join(', ');
  const result = await pool.query(
    `UPDATE parents SET ${fields} WHERE parent_id = $1 RETURNING *`,
    [id, ...Object.values(data)]
  );
  if (!result.rows.length) throw new Error(`Parent ${id} not found`);
  return result.rows[0];
};

export const linkStudentToParent = async (parentId, studentId) => {
  await pool.query(
    `INSERT INTO student_parents (student_id, parent_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
    [studentId, parentId]
  );
};

export const getCommLogs = async (parentId) => {
  const result = await pool.query(`
    SELECT cl.*, s.name AS student_name
    FROM communication_log cl
    LEFT JOIN students s ON s.student_id = cl.student_id
    WHERE cl.parent_id = $1
    ORDER BY cl.logged_at DESC`, [parentId]);
  return result.rows;
};

export const addCommLog = async (parentId, studentId, logType, note) => {
  const result = await pool.query(
    `INSERT INTO communication_log (parent_id, student_id, log_type, note) VALUES ($1,$2,$3,$4) RETURNING *`,
    [parentId, studentId ?? null, logType, note ?? null]
  );
  return result.rows[0];
};

const getOutstandingDues = async (parentId) => {
  const result = await pool.query(`
    SELECT s.student_id, s.name AS student_name,
           sec.class, sec.section,
           fr.fee_id, fr.month, fr.year, fr.status,
           fr.amount_due - fr.amount_paid AS outstanding
    FROM student_parents sp
    JOIN students s     ON s.student_id   = sp.student_id
    JOIN sections sec   ON sec.section_id = s.section_id
    JOIN fee_records fr ON fr.student_id  = s.student_id
    WHERE sp.parent_id = $1
      AND fr.status IN ('Unpaid', 'Partial', 'Late')
    ORDER BY fr.year DESC, fr.month DESC
  `, [parentId]);
  return result.rows;
};

export const notifyOutstandingFees = async (parentId) => {
  // 1. Get parent
  const pRes = await pool.query(`SELECT * FROM parents WHERE parent_id = $1`, [parentId]);
  if (!pRes.rows.length) throw new Error('Parent not found');
  const parent = pRes.rows[0];

  // 2. Resolve number (prefer whatsapp, fall back to phone)
  const toNumber = parent.whatsapp || parent.phone;
  if (!toNumber) throw new Error('No phone/WhatsApp number on record for this parent');

  // 3. Outstanding dues
  const dues = await getOutstandingDues(parentId);
  if (!dues.length) throw new Error('No outstanding fees found for this parent\'s children');

  const enriched = dues.map(d => ({ ...d, month_label: MONTH_LABELS[d.month] ?? d.month }));

  // 4. Send message via whatsapp-web.js (free)
  const { messageId, to } = await sendFeeReminder(toNumber, parent.father_name, enriched);

  // 5. Auto-log each notification in communication_log
  for (const d of dues) {
    await pool.query(`
      INSERT INTO communication_log (parent_id, student_id, log_type, note)
      VALUES ($1,$2,'Notice',$3)`,
      [
        parentId, d.student_id,
        `WhatsApp fee reminder sent to ${to}. ` +
        `Outstanding: PKR ${parseFloat(d.outstanding).toLocaleString()} ` +
        `for ${MONTH_LABELS[d.month]} ${d.year}. MsgID: ${messageId}`,
      ]
    );
  }

  return {
    sent_to:       to,
    message_id:    messageId,
    dues_notified: enriched.length,
    students:      [...new Set(enriched.map(d => d.student_name))],
  };
};