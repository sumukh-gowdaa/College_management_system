const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { getDb } = require('./database');

const SEED_DATA_PATH = path.resolve(__dirname, 'seed-data.json');

function loadSeedData() {
  const raw = fs.readFileSync(SEED_DATA_PATH, 'utf8');
  return JSON.parse(raw);
}

function mapRoleSlug(roleId, rolesList) {
  const role = rolesList.find((r) => r.id === roleId);
  if (!role) return 'student';
  if (role.slug === 'department_coordinator') return 'coordinator';
  return role.slug;
}

function normalizeDateOnly(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function seedDatabase({ force = false } = {}) {
  const db = getDb();
  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (!force && existing.count > 0) {
    return { seeded: false, message: 'Database already populated.' };
  }

  const data = loadSeedData();

  db.exec('BEGIN');
  try {
    if (force) {
      db.exec(`
        DELETE FROM faq_entries;
        DELETE FROM exam_marks;
        DELETE FROM exams;
        DELETE FROM fee_records;
        DELETE FROM assignment_submissions;
        DELETE FROM assignments;
        DELETE FROM attendance_records;
        DELETE FROM timetable_slots;
        DELETE FROM subjects;
        DELETE FROM users;
        DELETE FROM courses;
        DELETE FROM departments;
      `);
    }

    // 1. Departments
    const deptIdMap = new Map();
    const insertDept = db.prepare(
      'INSERT INTO departments (code, name, description) VALUES (?, ?, ?)'
    );
    for (const dept of data.departments || []) {
      const desc = `${dept.building || 'Academic Block'}${
        dept.establishedYear ? ` • Est. ${dept.establishedYear}` : ''
      }`;
      const res = insertDept.run(dept.code, dept.name, desc);
      deptIdMap.set(dept.id, Number(res.lastInsertRowid));
    }

    // 2. Courses
    const courseIdMap = new Map();
    const insertCourse = db.prepare(
      'INSERT INTO courses (department_id, code, name, total_semesters) VALUES (?, ?, ?, ?)'
    );
    for (const course of data.courses || []) {
      const deptSqlId = deptIdMap.get(course.departmentId);
      if (!deptSqlId) continue;
      const res = insertCourse.run(
        deptSqlId,
        course.code,
        course.name,
        course.totalSemesters || 8
      );
      courseIdMap.set(course.id, Number(res.lastInsertRowid));
    }

    // Semester lookup (e.g. sem_cse_5 -> 5)
    const semesterNumMap = new Map();
    for (const sem of data.semesters || []) {
      semesterNumMap.set(sem.id, Number(sem.number) || 5);
    }

    // Profile lookup by userId
    const profileMap = new Map();
    for (const prof of data.profiles || []) {
      profileMap.set(prof.userId, prof);
    }

    // 3. Users (hash every password from seed-data.json with bcrypt before storing in SQLite)
    const userIdMap = new Map();
    const insertUser = db.prepare(
      `INSERT INTO users
       (reg_number, full_name, email, password_hash, role, department_id, course_id, semester, phone, address, bio, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const u of data.users || []) {
      const role = mapRoleSlug(u.roleId, data.roles || []);
      const prof = profileMap.get(u.id) || {};
      const regNumber =
        prof.registrationNumber || prof.employeeCode || u.id.toUpperCase();
      const deptSqlId =
        role === 'admin' ? null : deptIdMap.get(prof.departmentId) || null;
      const courseSqlId =
        role === 'student' ? courseIdMap.get(prof.courseId) || null : null;
      const semester =
        role === 'student' ? semesterNumMap.get(prof.semesterId) || 5 : null;
      const address =
        prof.officeLocation ||
        (prof.batch ? `Batch ${prof.batch} • Section ${prof.section || 'A'}` : '');
      const bio =
        prof.designation ||
        prof.specialization ||
        (role === 'student'
          ? `Undergraduate student (${prof.batch || '2024-2028'}, Section ${prof.section || 'A'}) at Vanguard Institute of Technology.`
          : '');

      const plainInput = String(u.password || '').trim() || 'Campus@123';
      const passwordHash = bcrypt.hashSync(plainInput, 10);

      const res = insertUser.run(
        regNumber,
        u.fullName,
        String(u.email).toLowerCase(),
        passwordHash,
        role,
        deptSqlId,
        courseSqlId,
        semester,
        prof.phone || '',
        address,
        bio,
        u.isActive === false ? 0 : 1
      );
      userIdMap.set(u.id, Number(res.lastInsertRowid));
    }

    // 4. Subjects
    const subjectIdMap = new Map();
    const subjectMetaMap = new Map();
    const insertSubject = db.prepare(
      `INSERT INTO subjects (code, name, department_id, course_id, semester, credits, faculty_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const subj of data.subjects || []) {
      const deptSqlId = deptIdMap.get(subj.departmentId);
      const courseSqlId = courseIdMap.get(subj.courseId);
      const facSqlId = userIdMap.get(subj.facultyId) || null;
      const semNum = semesterNumMap.get(subj.semesterId) || 5;
      if (!deptSqlId || !courseSqlId) continue;

      const res = insertSubject.run(
        subj.code,
        subj.name,
        deptSqlId,
        courseSqlId,
        semNum,
        subj.credits || 3,
        facSqlId
      );
      const sqlId = Number(res.lastInsertRowid);
      subjectIdMap.set(subj.id, sqlId);
      subjectMetaMap.set(subj.id, {
        sqlId,
        deptSqlId,
        courseSqlId,
        semNum,
        facSqlId,
      });
    }

    // 5. Timetable slots
    const insertSlot = db.prepare(
      `INSERT INTO timetable_slots
       (department_id, course_id, semester, subject_id, faculty_id, day_of_week, start_time, end_time, room)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const slot of data.timetable || []) {
      const meta = subjectMetaMap.get(slot.subjectId);
      const facSqlId = userIdMap.get(slot.facultyId) || meta?.facSqlId;
      if (!meta || !facSqlId) continue;

      insertSlot.run(
        deptIdMap.get(slot.departmentId) || meta.deptSqlId,
        meta.courseSqlId,
        semesterNumMap.get(slot.semesterId) || meta.semNum,
        meta.sqlId,
        facSqlId,
        slot.dayOfWeek,
        slot.startTime,
        slot.endTime,
        slot.room
      );
    }

    // 6. Attendance records
    const insertAttendance = db.prepare(
      `INSERT OR IGNORE INTO attendance_records
       (subject_id, student_id, attendance_date, status, marked_by, remarks)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const att of data.attendance || []) {
      const subjSqlId = subjectIdMap.get(att.subjectId);
      const stuSqlId = userIdMap.get(att.studentId);
      const markedBySqlId = userIdMap.get(att.markedById);
      if (!subjSqlId || !stuSqlId || !markedBySqlId) continue;

      insertAttendance.run(
        subjSqlId,
        stuSqlId,
        normalizeDateOnly(att.date),
        att.status,
        markedBySqlId,
        att.status === 'Late' ? 'Arrived late' : ''
      );
    }

    // 7. Assignments & Submissions
    const insertAssignment = db.prepare(
      `INSERT INTO assignments
       (subject_id, title, description, due_date, max_marks, reference_link, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertSubmission = db.prepare(
      `INSERT OR IGNORE INTO assignment_submissions
       (assignment_id, student_id, submission_type, submission_url, notes, status, marks_obtained, feedback, graded_by, submitted_at, graded_at)
       VALUES (?, ?, 'link', ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const asg of data.assignments || []) {
      const subjSqlId = subjectIdMap.get(asg.subjectId);
      const facSqlId = userIdMap.get(asg.facultyId);
      if (!subjSqlId || !facSqlId) continue;

      const res = insertAssignment.run(
        subjSqlId,
        asg.title,
        asg.description || '',
        normalizeDateOnly(asg.dueDate),
        asg.maxMarks || 20,
        asg.attachmentUrl || '',
        facSqlId
      );
      const asgSqlId = Number(res.lastInsertRowid);

      for (const subm of asg.submissions || []) {
        if (!subm.submittedAt && subm.status === 'Pending') continue;
        const stuSqlId = userIdMap.get(subm.studentId);
        if (!stuSqlId) continue;

        const isGraded = subm.marksAwarded !== null && subm.marksAwarded !== undefined;
        insertSubmission.run(
          asgSqlId,
          stuSqlId,
          subm.submissionUrl || '',
          subm.remarks || '',
          isGraded ? 'Graded' : 'Submitted',
          isGraded ? subm.marksAwarded : null,
          isGraded ? subm.remarks || '' : '',
          isGraded ? facSqlId : null,
          String(subm.submittedAt).replace('T', ' ').replace('Z', ''),
          isGraded ? String(subm.submittedAt).replace('T', ' ').replace('Z', '') : null
        );
      }
    }

    // 8. Fee records (synthetic/mock data only)
    const insertFee = db.prepare(
      `INSERT INTO fee_records
       (student_id, semester, fee_head, description, amount_due, amount_paid, due_date, status, receipt_ref, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const fee of data.feeRecords || []) {
      const stuSqlId = userIdMap.get(fee.studentId);
      if (!stuSqlId) continue;

      const semNum = semesterNumMap.get(fee.semesterId) || 5;
      insertFee.run(
        stuSqlId,
        semNum,
        fee.feeHead,
        `Semester ${semNum} ${fee.feeHead} Fee (Synthetic Demo)`,
        fee.amountDue,
        fee.amountPaid,
        normalizeDateOnly(fee.dueDate),
        fee.status,
        fee.receiptRef || '',
        fee.paidDate || null
      );
    }

    // 9. Exams (End Semester schedule + Internal Assessment 1 exams matching examResults)
    const insertExam = db.prepare(
      `INSERT INTO exams
       (subject_id, title, exam_type, exam_date, start_time, end_time, room, max_marks, passing_marks, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const adminFallbackId = userIdMap.get('user_adm_01') || [...userIdMap.values()][0];

    for (const ex of data.exams || []) {
      const meta = subjectMetaMap.get(ex.subjectId);
      if (!meta) continue;
      const mappedType = ex.examType === 'End Semester' ? 'Final' : ex.examType;
      insertExam.run(
        meta.sqlId,
        `Sem 5 ${ex.examType}`,
        mappedType === 'Mid-Term' || mappedType === 'Practical' ? mappedType : 'Final',
        normalizeDateOnly(ex.examDate),
        ex.startTime,
        ex.endTime,
        ex.room,
        ex.maxMarks || 100,
        Math.round((ex.maxMarks || 100) * 0.4),
        meta.facSqlId || adminFallbackId
      );
    }

    const assessmentExamMap = new Map();
    const insertMark = db.prepare(
      `INSERT OR IGNORE INTO exam_marks (exam_id, student_id, marks_obtained, remarks, entered_by)
       VALUES (?, ?, ?, ?, ?)`
    );

    for (const r of data.examResults || []) {
      const meta = subjectMetaMap.get(r.subjectId);
      const stuSqlId = userIdMap.get(r.studentId);
      if (!meta || !stuSqlId) continue;

      const key = `${r.subjectId}::${r.assessmentName}`;
      let examSqlId = assessmentExamMap.get(key);
      if (!examSqlId) {
        const exRes = insertExam.run(
          meta.sqlId,
          r.assessmentName,
          'Mid-Term',
          normalizeDateOnly(r.publishedAt),
          '10:00',
          '11:30',
          'Assessment Hall',
          r.maxMarks || 50,
          Math.round((r.maxMarks || 50) * 0.4),
          meta.facSqlId || adminFallbackId
        );
        examSqlId = Number(exRes.lastInsertRowid);
        assessmentExamMap.set(key, examSqlId);
      }

      insertMark.run(
        examSqlId,
        stuSqlId,
        r.marksObtained,
        `Grade ${r.grade} (${r.status})`,
        meta.facSqlId || adminFallbackId
      );
    }

    // 10. Approved FAQ Knowledge Base entries (for grounded AI Assistant responses)
    const insertFaq = db.prepare(
      `INSERT OR REPLACE INTO faq_entries (ext_id, category, question, answer, last_updated)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const faq of data.faqKnowledgeBase || []) {
      insertFaq.run(
        faq.id,
        faq.category,
        faq.question,
        faq.answer,
        faq.lastUpdated || null
      );
    }

    db.exec('COMMIT');
    return {
      seeded: true,
      institution: data.meta?.institutionName || 'Vanguard Institute of Technology',
      usersCount: (data.users || []).length,
      message: 'Vanguard Institute of Technology synthetic dataset seeded with bcrypt-hashed passwords.',
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (require.main === module) {
  const result = seedDatabase({ force: false });
  console.log(result.message);
}

module.exports = { seedDatabase };
