// src/controllers/parent.controller.js
import * as svc from '../services/parent.service.js';
import { getWhatsAppStatus } from '../services/whatsapp.service.js';

export const getAll  = async (req, res) => {
  try { res.json(await svc.getAllParents()); }
  catch(e){ res.status(500).json({error:e.message}); }
};
export const create  = async (req, res) => {
  try { res.status(201).json(await svc.createParent(req.body)); }
  catch(e){ res.status(500).json({error:e.message}); }
};
export const update  = async (req, res) => {
  try { res.json(await svc.updateParent(req.params.id, req.body)); }
  catch(e){ res.status(500).json({error:e.message}); }
};
export const link    = async (req, res) => {
  try { await svc.linkStudentToParent(req.params.id, req.body.studentId); res.json({success:true}); }
  catch(e){ res.status(500).json({error:e.message}); }
};
export const getLogs = async (req, res) => {
  try { res.json(await svc.getCommLogs(req.params.id)); }
  catch(e){ res.status(500).json({error:e.message}); }
};
export const addLog  = async (req, res) => {
  try { res.status(201).json(await svc.addCommLog(req.params.id, req.body.student_id, req.body.log_type, req.body.note)); }
  catch(e){ res.status(500).json({error:e.message}); }
};

// GET /api/whatsapp/status  — returns { status, qrBase64 }
export const whatsappStatus = (req, res) => {
  res.json(getWhatsAppStatus());
};

// POST /api/parents/:id/notify
export const notify = async (req, res) => {
  try {
    const result = await svc.notifyOutstandingFees(req.params.id);
    res.json(result);
  } catch(e) {
    const isBusiness = [
      'Parent not found', 'No phone', 'No outstanding', 'not connected', 'not ready',
    ].some(m => e.message.includes(m));
    res.status(isBusiness ? 400 : 500).json({ error: e.message });
  }
};