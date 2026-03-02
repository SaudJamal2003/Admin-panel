// src/controllers/teacher.controller.js
import * as svc from '../services/teacher.service.js';

export const getAll     = async (req, res) => { try { res.json(await svc.getAllTeachers()); }                                                      catch(e){ res.status(500).json({error:e.message}); }};
export const getById    = async (req, res) => { try { res.json(await svc.getTeacherById(req.params.id)); }                                         catch(e){ res.status(500).json({error:e.message}); }};
export const create     = async (req, res) => { try { res.status(201).json(await svc.createTeacher(req.body)); }                                   catch(e){ res.status(500).json({error:e.message}); }};
export const update     = async (req, res) => { try { res.json(await svc.updateTeacher(req.params.id, req.body)); }                                catch(e){ res.status(500).json({error:e.message}); }};
export const remove     = async (req, res) => { try { await svc.deleteTeacher(req.params.id); res.json({success:true}); }                          catch(e){ res.status(500).json({error:e.message}); }};
export const subjects   = async (req, res) => { try { res.json(await svc.assignSubjects(req.params.id, req.body.subjectIds)); }                    catch(e){ res.status(500).json({error:e.message}); }};
export const attendance = async (req, res) => { try { res.json(await svc.markStaffAttendance(req.params.id, req.body.date, req.body.status)); }    catch(e){ res.status(500).json({error:e.message}); }};