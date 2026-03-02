// src/services/teacher.service.js
import pool from '../db/index.js';

// Only real columns in the teachers table
const TEACHER_COLUMNS = new Set([
  'name', 'designation', 'joining_date', 'status',
  'phone', 'email', 'salary', 'photo_url'
]);

export const getAllTeachers = async () => {
  const result = await pool.query(`
    SELECT t.*,
      ARRAY_AGG(DISTINCT s.subject_name) FILTER (WHERE s.subject_name IS NOT NULL) AS subjects,
      ARRAY_AGG(DISTINCT (sec.class || '-' || sec.section)) FILTER (WHERE sec.section_id IS NOT NULL) AS sections
    FROM teachers t
    LEFT JOIN teacher_subjects ts ON ts.teacher_id = t.teacher_id
    LEFT JOIN subjects s          ON s.subject_id  = ts.subject_id
    LEFT JOIN sections sec        ON sec.class_teacher_id = t.teacher_id
    GROUP BY t.teacher_id
    ORDER BY t.name
  `);
  return result.rows;
};

export const getTeacherById = async (id) => {
  const [teacher, attendance, salary] = await Promise.all([
    pool.query(`
      SELECT t.*,
        ARRAY_AGG(DISTINCT s.subject_name) FILTER (WHERE s.subject_name IS NOT NULL) AS subjects
      FROM teachers t
      LEFT JOIN teacher_subjects ts ON ts.teacher_id = t.teacher_id
      LEFT JOIN subjects s          ON s.subject_id  = ts.subject_id
      WHERE t.teacher_id = $1
      GROUP BY t.teacher_id`, [id]),
    pool.query(`SELECT * FROM staff_attendance  WHERE teacher_id = $1 ORDER BY date DESC LIMIT 30`, [id]),
    pool.query(`SELECT * FROM salary_records    WHERE teacher_id = $1 ORDER BY year DESC, month DESC`, [id]),
  ]);
  return { ...teacher.rows[0], attendance: attendance.rows, salary: salary.rows };
};

export const createTeacher = async (data) => {
  const { name, designation, joining_date, status, phone, email, salary, photo_url } = data;
  const result = await pool.query(`
    INSERT INTO teachers (name, designation, joining_date, status, phone, email, salary, photo_url)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      name,
      designation  ?? 'Teacher',
      joining_date ?? new Date(),
      status       ?? 'Active',
      phone        ?? null,
      email        ?? null,
      salary       ?? 0,
      photo_url    ?? null,
    ]);
  return result.rows[0];
};

export const updateTeacher = async (id, rawData) => {
  // Strip out joined/virtual fields — only keep real teacher table columns
  const data = Object.fromEntries(
    Object.entries(rawData).filter(([k]) => TEACHER_COLUMNS.has(k))
  );

  if (!Object.keys(data).length) {
    throw new Error('No valid fields to update');
  }

  const fields = Object.keys(data).map((k, i) => `${k} = $${i + 2}`).join(', ');
  const result = await pool.query(
    `UPDATE teachers SET ${fields} WHERE teacher_id = $1 RETURNING *`,
    [id, ...Object.values(data)]
  );

  if (!result.rows.length) throw new Error(`Teacher ${id} not found`);
  return result.rows[0];
};

export const deleteTeacher = async (id) => {
  await pool.query(`DELETE FROM teachers WHERE teacher_id = $1`, [id]);
};

export const assignSubjects = async (teacherId, subjectIds) => {
  await pool.query(`DELETE FROM teacher_subjects WHERE teacher_id = $1`, [teacherId]);
  for (const sid of subjectIds) {
    await pool.query(
      `INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [teacherId, sid]
    );
  }
  return { success: true };
};

export const markStaffAttendance = async (teacherId, date, status) => {
  const result = await pool.query(`
    INSERT INTO staff_attendance (teacher_id, date, status) VALUES ($1,$2,$3)
    ON CONFLICT (teacher_id, date) DO UPDATE SET status = EXCLUDED.status
    RETURNING *`, [teacherId, date, status]);
  return result.rows[0];
};