// src/services/salary.service.js
import pool from '../db/index.js';

export const getSalaryRecords = async (month, year) => {
  const result = await pool.query(`
    SELECT sr.*, t.name AS teacher_name, t.designation
    FROM salary_records sr
    JOIN teachers t ON t.teacher_id = sr.teacher_id
    WHERE sr.month = $1 AND sr.year = $2
    ORDER BY t.name`, [month, year]);
  return result.rows;
};

export const generateMonthlySalaries = async (month, year) => {
  const teachers = await pool.query(
    `SELECT teacher_id, salary FROM teachers WHERE status = 'Active'`
  );
  const results = [];
  for (const t of teachers.rows) {
    try {
      const r = await pool.query(`
        INSERT INTO salary_records (teacher_id, month, year, base_salary)
        VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *`,
        [t.teacher_id, month, year, t.salary]);
      results.push(...r.rows);
    } catch (_) { /* skip */ }
  }
  return results;
};

export const updateSalaryRecord = async (salaryId, data) => {
  const { deductions, advance, status, payment_date } = data;
  const result = await pool.query(`
    UPDATE salary_records
    SET deductions=$2, advance=$3, status=$4, payment_date=$5
    WHERE salary_id=$1 RETURNING *`,
    [salaryId, deductions ?? 0, advance ?? 0, status, payment_date ?? null]);
  return result.rows[0];
};