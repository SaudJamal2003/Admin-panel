// src/controllers/section.controller.js
import * as svc from '../services/section.service.js';

export const getAll = async (req, res) => { try { res.json(await svc.getAllSections()); }                                    catch(e){ res.status(500).json({error:e.message}); }};
export const create = async (req, res) => { try { res.status(201).json(await svc.createSection(req.body)); }                catch(e){ res.status(500).json({error:e.message}); }};
export const update = async (req, res) => { try { res.json(await svc.updateSection(req.params.id, req.body)); }             catch(e){ res.status(500).json({error:e.message}); }};
export const remove = async (req, res) => { try { await svc.deleteSection(req.params.id); res.json({success:true}); }      catch(e){ res.status(500).json({error:e.message}); }};