// src/controllers/fee.controller.js
import * as svc from '../services/fee.service.js';

export const getStructure    = async (req, res) => { try { res.json(await svc.getFeeStructure()); } catch(e){ res.status(500).json({error:e.message}); }};
export const saveStructure   = async (req, res) => { try { res.json(await svc.upsertFeeStructure(req.body.class, req.body.monthly_fee, req.body.admission_fee, req.body.annual_fee)); } catch(e){ res.status(500).json({error:e.message}); }};
export const generateFees    = async (req, res) => { try { res.json(await svc.generateMonthlyFees(req.body.month, req.body.year)); } catch(e){ res.status(500).json({error:e.message}); }};
export const getRecords      = async (req, res) => { try { res.json(await svc.getFeeRecords(req.query)); } catch(e){ res.status(500).json({error:e.message}); }};
export const updateRecord    = async (req, res) => { try { res.json(await svc.updateFeeRecord(req.params.id, req.body.amount_paid, req.body.status, req.body.receipt_number)); } catch(e){ res.status(500).json({error:e.message}); }};
export const getConcessions  = async (req, res) => { try { res.json(await svc.getConcessions()); } catch(e){ res.status(500).json({error:e.message}); }};

export const searchStudents  = async (req, res) => {
  try {
    res.json(await svc.searchStudents(req.query.name ?? '', req.query.section_id));
  } catch(e) { res.status(500).json({error:e.message}); }
};

export const addConcession   = async (req, res) => {
  try {
    const { student_id, section_id, discount_pct, reason } = req.body;
    const result = await svc.addConcession(student_id, section_id, discount_pct, reason);
    res.status(201).json(result);
  } catch(e) {
    // Return 422 for business-logic validation errors so the frontend can show the right message
    const status = e.code === 'STUDENT_NOT_IN_SECTION' ? 422 : 500;
    res.status(status).json({ error: e.message, code: e.code });
  }
};