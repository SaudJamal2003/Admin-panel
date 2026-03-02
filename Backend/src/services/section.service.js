// src/services/section.service.js
import pool from '../db/index.js';

// Only real columns in the sections table
const SECTION_COLUMNS = new Set([
  'class', 'section', 'class_teacher_id'
]);

export const getAllSections = async () => {
  const result = await pool.query(`
    SELECT sec.*, t.name AS class_teacher_name,
      COUNT(s.student_id) AS student_count
    FROM sections sec
    LEFT JOIN teachers t ON t.teacher_id  = sec.class_teacher_id
    LEFT JOIN students s ON s.section_id  = sec.section_id
    GROUP BY sec.section_id, t.name
    ORDER BY sec.class, sec.section
  `);
  return result.rows;
};

export const createSection = async ({ class: cls, section, class_teacher_id }) => {
  const result = await pool.query(
    `INSERT INTO sections (class, section, class_teacher_id) VALUES ($1,$2,$3) RETURNING *`,
    [cls, section, class_teacher_id ?? null]
  );
  return result.rows[0];
};

export const updateSection = async (id, rawData) => {
  // Strip joined/virtual fields — only keep real section table columns
  const data = Object.fromEntries(
    Object.entries(rawData).filter(([k]) => SECTION_COLUMNS.has(k))
  );

  if (!Object.keys(data).length) {
    throw new Error('No valid fields to update');
  }

  const fields = Object.keys(data).map((k, i) => `${k} = $${i + 2}`).join(', ');
  const result = await pool.query(
    `UPDATE sections SET ${fields} WHERE section_id = $1 RETURNING *`,
    [id, ...Object.values(data)]
  );

  if (!result.rows.length) throw new Error(`Section ${id} not found`);
  return result.rows[0];
};

export const deleteSection = async (id) => {
  await pool.query(`DELETE FROM sections WHERE section_id = $1`, [id]);
};