// src/controllers/dashboard.controller.js
import { getDashboardStats, getMonthlyRevenueTrend } from '../services/dashboard.service.js';

export const getStats = async (req, res) => {
  try { res.json(await getDashboardStats()); }
  catch (e) { res.status(500).json({ error: e.message }); }
};

export const getRevenueTrend = async (req, res) => {
  try { res.json(await getMonthlyRevenueTrend()); }
  catch (e) { res.status(500).json({ error: e.message }); }
};