// src/routes/index.js
import { Router } from 'express';

import * as dashCtrl    from '../controllers/dashboard.controller.js';
import * as studentCtrl from '../controllers/student.controller.js';
import * as teacherCtrl from '../controllers/teacher.controller.js';
import * as sectionCtrl from '../controllers/section.controller.js';
import * as feeCtrl     from '../controllers/fee.controller.js';
import * as salaryCtrl  from '../controllers/salary.controller.js';
import * as parentCtrl  from '../controllers/parent.controller.js';

const router = Router();

// ── WhatsApp status (for QR scanner in frontend) ─────────────────
router.get('/whatsapp/status', parentCtrl.whatsappStatus);

// ── Dashboard ────────────────────────────────────────────────────
router.get('/dashboard/stats',            dashCtrl.getStats);
router.get('/dashboard/revenue-trend',    dashCtrl.getRevenueTrend);

// ── Students ─────────────────────────────────────────────────────
router.get   ('/students',                studentCtrl.getAll);
router.get   ('/students/:id',            studentCtrl.getById);
router.post  ('/students',                studentCtrl.create);
router.put   ('/students/:id',            studentCtrl.update);
router.delete('/students/:id',            studentCtrl.remove);
router.post  ('/students/:id/promote',    studentCtrl.promote);
router.post  ('/students/:id/attendance', studentCtrl.attendance);

// ── Teachers / Staff ─────────────────────────────────────────────
router.get   ('/teachers',                   teacherCtrl.getAll);
router.get   ('/teachers/:id',               teacherCtrl.getById);
router.post  ('/teachers',                   teacherCtrl.create);
router.put   ('/teachers/:id',               teacherCtrl.update);
router.delete('/teachers/:id',               teacherCtrl.remove);
router.put   ('/teachers/:id/subjects',      teacherCtrl.subjects);
router.post  ('/teachers/:id/attendance',    teacherCtrl.attendance);

// ── Sections ─────────────────────────────────────────────────────
router.get   ('/sections',                sectionCtrl.getAll);
router.post  ('/sections',                sectionCtrl.create);
router.put   ('/sections/:id',            sectionCtrl.update);
router.delete('/sections/:id',            sectionCtrl.remove);

// ── Fees ─────────────────────────────────────────────────────────
router.get ('/fees/structure',            feeCtrl.getStructure);
router.post('/fees/structure',            feeCtrl.saveStructure);
router.post('/fees/generate',             feeCtrl.generateFees);
router.get ('/fees/records',              feeCtrl.getRecords);
router.put ('/fees/records/:id',          feeCtrl.updateRecord);
router.get ('/fees/concessions',          feeCtrl.getConcessions);
router.post('/fees/concessions',          feeCtrl.addConcession);
router.get ('/fees/students/search',      feeCtrl.searchStudents);

// ── Salaries ─────────────────────────────────────────────────────
router.get ('/salaries',                  salaryCtrl.getRecords);
router.post('/salaries/generate',         salaryCtrl.generate);
router.put ('/salaries/:id',              salaryCtrl.update);

// ── Parents ──────────────────────────────────────────────────────
router.get ('/parents',                   parentCtrl.getAll);
router.post('/parents',                   parentCtrl.create);
router.put ('/parents/:id',               parentCtrl.update);
router.post('/parents/:id/link',          parentCtrl.link);
router.get ('/parents/:id/logs',          parentCtrl.getLogs);
router.post('/parents/:id/logs',          parentCtrl.addLog);
router.post('/parents/:id/notify',        parentCtrl.notify);

export default router;