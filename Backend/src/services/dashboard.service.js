// src/services/dashboard.service.js
import pool from '../db/index.js';

export const getDashboardStats = async () => {
  const feeStats = await pool.query(`
    SELECT
      COALESCE(SUM(amount_due),0)  AS total_due,
      COALESCE(SUM(amount_paid),0) AS total_collected,
      COUNT(*) FILTER (WHERE status = 'Paid')    AS paid_count,
      COUNT(*) FILTER (WHERE status = 'Unpaid')  AS unpaid_count,
      COUNT(*) FILTER (WHERE status = 'Partial') AS partial_count,
      COUNT(*) FILTER (WHERE status = 'Late')    AS late_count
    FROM fee_records
    WHERE month = EXTRACT(MONTH FROM NOW())
      AND year  = EXTRACT(YEAR  FROM NOW())
  `);

  const salaryStats = await pool.query(`
    SELECT
      COALESCE(SUM(net_salary),0) AS total_salaries,
      COUNT(*) FILTER (WHERE status = 'Paid') AS paid_count
    FROM salary_records
    WHERE month = EXTRACT(MONTH FROM NOW())
      AND year  = EXTRACT(YEAR  FROM NOW())
  `);

  const studentCount = await pool.query(
    `SELECT COUNT(*) AS total FROM students WHERE academic_status = 'Active'`
  );
  const teacherCount = await pool.query(
    `SELECT COUNT(*) AS total FROM teachers WHERE status = 'Active'`
  );

  const outstandingFees = await pool.query(`
    SELECT s.name, s.roll_number, sec.class, sec.section,
           fr.amount_due - fr.amount_paid AS outstanding,
           fr.status, fr.month, fr.year
    FROM fee_records fr
    JOIN students s   ON s.student_id   = fr.student_id
    JOIN sections sec ON sec.section_id = s.section_id
    WHERE fr.status IN ('Unpaid','Partial','Late')
    ORDER BY outstanding DESC
    LIMIT 20
  `);

  const fs = feeStats.rows[0];
  const ss = salaryStats.rows[0];
  return {
    totalDue:       parseFloat(fs.total_due),
    totalCollected: parseFloat(fs.total_collected),
    totalPending:   parseFloat(fs.total_due) - parseFloat(fs.total_collected),
    totalSalaries:  parseFloat(ss.total_salaries),
    netPosition:    parseFloat(fs.total_collected) - parseFloat(ss.total_salaries),
    feeBreakdown:   { paid: +fs.paid_count, unpaid: +fs.unpaid_count, partial: +fs.partial_count, late: +fs.late_count },
    activeStudents: +studentCount.rows[0].total,
    activeTeachers: +teacherCount.rows[0].total,
    outstandingFees: outstandingFees.rows,
  };
};

export const getMonthlyRevenueTrend = async () => {
  const result = await pool.query(`
    SELECT month, year, SUM(amount_paid) AS collected, SUM(amount_due) AS due
    FROM fee_records GROUP BY year, month ORDER BY year, month LIMIT 12
  `);
  return result.rows;
};