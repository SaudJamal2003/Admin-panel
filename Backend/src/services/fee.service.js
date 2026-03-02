// src/services/fee.service.js
import pool from '../db/index.js';

export const getFeeStructure = async () => {
  const result = await pool.query(`SELECT * FROM fee_structure ORDER BY class`);
  return result.rows;
};

export const upsertFeeStructure = async (cls, monthly_fee, admission_fee, annual_fee) => {
  const result = await pool.query(`
    INSERT INTO fee_structure (class, monthly_fee, admission_fee, annual_fee)
    VALUES ($1,$2,$3,$4)
    ON CONFLICT (class) DO UPDATE SET monthly_fee=$2, admission_fee=$3, annual_fee=$4
    RETURNING *`, [cls, monthly_fee, admission_fee, annual_fee]);
  return result.rows[0];
};

export const generateMonthlyFees = async (month, year) => {
  const students = await pool.query(`
    SELECT s.student_id, sec.class,
      COALESCE(c.discount_pct, 0) AS discount_pct,
      fs.monthly_fee
    FROM students s
    JOIN sections sec      ON sec.section_id = s.section_id
    JOIN fee_structure fs  ON fs.class       = sec.class
    LEFT JOIN concessions c ON c.student_id  = s.student_id
    WHERE s.academic_status = 'Active'
  `);

  const results = [];
  for (const st of students.rows) {
    const due = (parseFloat(st.monthly_fee) * (1 - parseFloat(st.discount_pct) / 100)).toFixed(2);
    try {
      const r = await pool.query(`
        INSERT INTO fee_records (student_id, month, year, amount_due, status)
        VALUES ($1,$2,$3,$4,'Unpaid')
        ON CONFLICT (student_id, month, year) DO NOTHING
        RETURNING *`, [st.student_id, month, year, due]);
      results.push(...r.rows);
    } catch (_) { /* skip */ }
  }
  return results;
};

export const getFeeRecords = async (filters = {}) => {
  const params = [];
  const conditions = [];
  if (filters.month)      { params.push(filters.month);      conditions.push(`fr.month     = $${params.length}`); }
  if (filters.year)       { params.push(filters.year);       conditions.push(`fr.year      = $${params.length}`); }
  if (filters.status)     { params.push(filters.status);     conditions.push(`fr.status    = $${params.length}`); }
  if (filters.section_id) { params.push(filters.section_id); conditions.push(`s.section_id = $${params.length}`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const result = await pool.query(`
    SELECT fr.*,
      s.name AS student_name, s.roll_number,
      sec.class, sec.section,
      COALESCE(c.discount_pct, 0) AS discount_pct
    FROM fee_records fr
    JOIN students s ON s.student_id = fr.student_id
    LEFT JOIN sections sec  ON sec.section_id = s.section_id
    LEFT JOIN concessions c ON c.student_id   = s.student_id
    ${where}
    ORDER BY fr.year DESC, fr.month DESC, sec.class, sec.section
  `, params);
  return result.rows;
};

export const updateFeeRecord = async (feeId, amountPaid, status, receiptNumber) => {
  const result = await pool.query(`
    UPDATE fee_records
    SET amount_paid=$2, status=$3, receipt_number=$4, paid_date=NOW()
    WHERE fee_id=$1 RETURNING *`,
    [feeId, amountPaid, status, receiptNumber ?? null]);
  return result.rows[0];
};

export const getConcessions = async () => {
  const result = await pool.query(`
    SELECT c.*,
      s.name AS student_name,
      sec.class, sec.section,
      fs.monthly_fee,
      ROUND(fs.monthly_fee * (1 - c.discount_pct / 100.0), 2) AS discounted_fee
    FROM concessions c
    JOIN students s    ON s.student_id   = c.student_id
    LEFT JOIN sections sec  ON sec.section_id = s.section_id
    LEFT JOIN fee_structure fs ON fs.class    = sec.class
    ORDER BY c.created_at DESC`);
  return result.rows;
};

// Search students by name + optional section for the concession form
export const searchStudents = async (name, sectionId) => {
  const params = [`%${name}%`];
  let sectionFilter = '';
  if (sectionId) {
    params.push(sectionId);
    sectionFilter = `AND s.section_id = $2`;
  }
  const result = await pool.query(`
    SELECT s.student_id, s.name, s.roll_number,
           sec.class, sec.section, sec.section_id,
           fs.monthly_fee,
           COALESCE(c.discount_pct, 0) AS existing_discount
    FROM students s
    LEFT JOIN sections sec     ON sec.section_id = s.section_id
    LEFT JOIN fee_structure fs ON fs.class        = sec.class
    LEFT JOIN concessions c   ON c.student_id    = s.student_id
    WHERE s.name ILIKE $1
      AND s.academic_status = 'Active'
      ${sectionFilter}
    ORDER BY sec.class, sec.section, s.name
    LIMIT 20
  `, params);
  return result.rows;
};

export const addConcession = async (studentId, sectionId, discountPct, reason) => {
  // 1. Verify the student exists and is enrolled in the given section
  const check = await pool.query(`
    SELECT s.student_id, s.name, s.section_id,
           sec.class, sec.section,
           fs.monthly_fee
    FROM students s
    JOIN sections sec     ON sec.section_id = s.section_id
    JOIN fee_structure fs ON fs.class        = sec.class
    WHERE s.student_id = $1
      AND s.section_id = $2
      AND s.academic_status = 'Active'
  `, [studentId, sectionId]);

  if (!check.rows.length) {
    const err = new Error('Student not found in the selected section, or is not currently enrolled.');
    err.code = 'STUDENT_NOT_IN_SECTION';
    throw err;
  }

  const student = check.rows[0];

  // 2. Upsert concession (one concession per student — update if exists)
  const concession = await pool.query(`
    INSERT INTO concessions (student_id, discount_pct, reason)
    VALUES ($1, $2, $3)
    ON CONFLICT (student_id)
    DO UPDATE SET discount_pct = EXCLUDED.discount_pct,
                  reason       = EXCLUDED.reason,
                  created_at   = NOW()
    RETURNING *
  `, [studentId, discountPct, reason ?? null]);

  // 3. Recalculate all UNPAID / PARTIAL fee records for this student
  //    so the new discounted amount is immediately reflected
  const discountedFee = parseFloat(student.monthly_fee) * (1 - discountPct / 100);

  await pool.query(`
    UPDATE fee_records
    SET amount_due = $1
    WHERE student_id = $2
      AND status IN ('Unpaid', 'Partial')
  `, [discountedFee.toFixed(2), studentId]);

  return {
    concession:    concession.rows[0],
    student_name:  student.name,
    class:         student.class,
    section:       student.section,
    original_fee:  parseFloat(student.monthly_fee),
    discounted_fee: parseFloat(discountedFee.toFixed(2)),
    discount_pct:  discountPct,
  };
};