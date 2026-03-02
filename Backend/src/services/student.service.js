// src/services/student.service.js
import pool from '../db/index.js';

// Whitelist: only real columns in the students table
const STUDENT_COLUMNS = new Set([
  'roll_number', 'name', 'parent_phone', 'section_id',
  'fees_status', 'admission_date', 'academic_status',
  'date_of_birth', 'photo_url'
]);

export const getAllStudents = async (sectionId = null) => {
  const params = [];
  let where = `WHERE 1=1`;
  if (sectionId) { params.push(sectionId); where += ` AND s.section_id = $${params.length}`; }

  const result = await pool.query(`
    SELECT s.*, sec.class, sec.section,
           p.father_name, p.phone AS parent_phone_direct, p.whatsapp, p.address AS parent_address
    FROM students s
    LEFT JOIN sections sec ON sec.section_id = s.section_id
    LEFT JOIN student_parents sp ON sp.student_id = s.student_id
    LEFT JOIN parents p ON p.parent_id = sp.parent_id
    ${where}
    ORDER BY sec.class, sec.section, s.roll_number
  `, params);
  return result.rows;
};

export const getStudentById = async (id) => {
  const [student, history, fees, attendance] = await Promise.all([
    pool.query(`
      SELECT s.*, sec.class, sec.section,
             p.father_name, p.phone AS parent_phone_direct,
             p.whatsapp, p.address AS parent_address, p.parent_id
      FROM students s
      LEFT JOIN sections sec ON sec.section_id = s.section_id
      LEFT JOIN student_parents sp ON sp.student_id = s.student_id
      LEFT JOIN parents p ON p.parent_id = sp.parent_id
      WHERE s.student_id = $1`, [id]),
    pool.query(`
      SELECT sh.*, fs.class AS from_class, ts.class AS to_class
      FROM student_history sh
      LEFT JOIN sections fs ON fs.section_id = sh.from_section
      LEFT JOIN sections ts ON ts.section_id = sh.to_section
      WHERE sh.student_id = $1 ORDER BY sh.change_date DESC`, [id]),
    pool.query(`SELECT * FROM fee_records WHERE student_id = $1 ORDER BY year DESC, month DESC`, [id]),
    pool.query(`SELECT * FROM student_attendance WHERE student_id = $1 ORDER BY date DESC LIMIT 30`, [id]),
  ]);
  return { ...student.rows[0], history: history.rows, fees: fees.rows, attendance: attendance.rows };
};

export const createStudent = async (data) => {
  const {
    roll_number, name, parent_phone, section_id,
    fees_status, admission_date, academic_status, date_of_birth, photo_url
  } = data;
  const result = await pool.query(`
    INSERT INTO students
      (roll_number, name, parent_phone, section_id, fees_status, admission_date, academic_status, date_of_birth, photo_url)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    RETURNING *`,
    [
      roll_number, name, parent_phone, section_id,
      fees_status ?? false,
      admission_date ?? new Date(),
      academic_status ?? 'Active',
      date_of_birth ?? null,
      photo_url ?? null,
    ]);
  return result.rows[0];
};

export const updateStudent = async (id, rawData) => {
  // Remove joined/virtual fields — only keep real student table columns
  const data = Object.fromEntries(
    Object.entries(rawData).filter(([k]) => STUDENT_COLUMNS.has(k))
  );

  if (!Object.keys(data).length) {
    throw new Error('No valid fields to update');
  }

  const fields = Object.keys(data).map((k, i) => `${k} = $${i + 2}`).join(', ');
  const result = await pool.query(
    `UPDATE students SET ${fields} WHERE student_id = $1 RETURNING *`,
    [id, ...Object.values(data)]
  );

  if (!result.rows.length) throw new Error(`Student ${id} not found`);
  return result.rows[0];
};

export const deleteStudent = async (id) => {
  await pool.query(`DELETE FROM students WHERE student_id = $1`, [id]);
};

export const promoteStudent = async (studentId, toSectionId, changeType, note) => {
  const student = await pool.query(
    `SELECT section_id FROM students WHERE student_id = $1`, [studentId]
  );
  const fromSection = student.rows[0]?.section_id;
  await pool.query(`UPDATE students SET section_id = $1 WHERE student_id = $2`, [toSectionId, studentId]);
  await pool.query(
    `INSERT INTO student_history (student_id, from_section, to_section, change_type, note)
     VALUES ($1,$2,$3,$4,$5)`,
    [studentId, fromSection, toSectionId, changeType ?? 'Promotion', note ?? null]
  );
  return { success: true };
};

export const markAttendance = async (studentId, date, status) => {
  const result = await pool.query(`
    INSERT INTO student_attendance (student_id, date, status)
    VALUES ($1,$2,$3)
    ON CONFLICT (student_id, date) DO UPDATE SET status = EXCLUDED.status
    RETURNING *`, [studentId, date, status]);
  return result.rows[0];
};