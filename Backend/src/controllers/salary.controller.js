// src/controllers/salary.controller.js
import * as svc from '../services/salary.service.js';

export const getRecords = async (req, res) => { try { res.json(await svc.getSalaryRecords(req.query.month, req.query.year)); } catch(e){ res.status(500).json({error:e.message}); }};
export const generate   = async (req, res) => { try { res.json(await svc.generateMonthlySalaries(req.body.month, req.body.year)); } catch(e){ res.status(500).json({error:e.message}); }};
export const update     = async (req, res) => { try { res.json(await svc.updateSalaryRecord(req.params.id, req.body)); } catch(e){ res.status(500).json({error:e.message}); }};