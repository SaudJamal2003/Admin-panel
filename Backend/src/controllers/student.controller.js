// // src/controllers/student.controller.js
// import * as studentService from '../services/student.service.js';

// export const getStudents = async (req, res, next) => {
//   try {
//     const students = await studentService.getAllStudents();
//     res.status(200).json(students);
//   } catch (error) {
//     next(error);
//   }
// };

// export const addStudent = async (req, res, next) => {
//   try {
//     const student = await studentService.createStudent(req.body);
//     res.status(201).json(student);
//   } catch (error) {
//     next(error);
//   }
// };
// src/controllers/student.controller.js
// src/controllers/student.controller.js
import * as svc from '../services/student.service.js';

export const getAll     = async (req, res) => { try { res.json(await svc.getAllStudents(req.query.section_id)); }                                   catch(e){ res.status(500).json({error:e.message}); }};
export const getById    = async (req, res) => { try { res.json(await svc.getStudentById(req.params.id)); }                                          catch(e){ res.status(500).json({error:e.message}); }};
export const create     = async (req, res) => { try { res.status(201).json(await svc.createStudent(req.body)); }                                    catch(e){ res.status(500).json({error:e.message}); }};
export const update     = async (req, res) => { try { res.json(await svc.updateStudent(req.params.id, req.body)); }                                 catch(e){ res.status(500).json({error:e.message}); }};
export const remove     = async (req, res) => { try { await svc.deleteStudent(req.params.id); res.json({success:true}); }                           catch(e){ res.status(500).json({error:e.message}); }};
export const promote    = async (req, res) => { try { res.json(await svc.promoteStudent(req.params.id, req.body.toSectionId, req.body.changeType, req.body.note)); } catch(e){ res.status(500).json({error:e.message}); }};
export const attendance = async (req, res) => { try { res.json(await svc.markAttendance(req.params.id, req.body.date, req.body.status)); }          catch(e){ res.status(500).json({error:e.message}); }};