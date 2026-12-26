const express = require('express');
const { z } = require('zod');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { computeFeeStatus, generateMockReceiptRef } = require('../utils/academic');

const router = express.Router();
router.use(authenticate);

const createFeeSchema = z.object({
  student_id: z.coerce.number().int().positive(),
  semester: z.coerce.number().int().min(1).max(12),
  fee_head: z.enum(['Tuition', 'Lab', 'Exam']),
  description: z.string().trim().max(200).optional().default(''),
  amount_due: z.coerce.number().min(0, 'Amount due must be 0 or greater.'),
  amount_paid: z.coerce.number().min(0, 'Amount paid must be 0 or greater.').default(0),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
});

const recordPaymentSchema = z.object({
  amount_paid: z.coerce.number().min(0, 'Paid amount cannot be negative.'),
});

router.get(
  '/',
  requireRoles('admin', 'coordinator', 'student'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const where = [];
    const params = [];

    if (req.user.role === 'student') {
      where.push('f.student_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'coordinator') {
      where.push('u.department_id = ?');
      params.push(req.user.department_id);
    }

    if (req.query.status) {
      where.push('f.status = ?');
      params.push(String(req.query.status));
    }
    if (req.query.fee_head) {
      where.push('f.fee_head = ?');
      params.push(String(req.query.fee_head));
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const fees = toPlainList(
      db
        .prepare(
          `SELECT f.*, u.reg_number, u.full_name, u.email, d.code AS department_code
           FROM fee_records f
           JOIN users u ON f.student_id = u.id
           LEFT JOIN departments d ON u.department_id = d.id
           ${whereClause}
           ORDER BY f.due_date ASC, u.reg_number ASC, f.fee_head ASC`
        )
        .all(...params)
    );

    const summary = fees.reduce(
      (acc, f) => {
        acc.total_due += Number(f.amount_due || 0);
        acc.total_paid += Number(f.amount_paid || 0);
        if (f.status === 'Paid') acc.paid_count += 1;
        else if (f.status === 'Partial') acc.partial_count += 1;
        else acc.pending_count += 1;
        return acc;
      },
      { total_due: 0, total_paid: 0, balance: 0, paid_count: 0, partial_count: 0, pending_count: 0 }
    );
    summary.balance = Math.max(0, summary.total_due - summary.total_paid);

    res.json({
      demoNotice: 'Demo / Synthetic Data Only — No real payment processing is performed.',
      summary,
      fees,
    });
  })
);

router.post(
  '/',
  requireRoles('admin'),
  validateBody(createFeeSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { student_id, semester, fee_head, description, amount_due, amount_paid, due_date } =
      req.body;

    const student = toPlain(
      db.prepare("SELECT id, role FROM users WHERE id = ? AND role = 'student'").get(student_id)
    );
    if (!student) throw new AppError(404, 'Target student not found.');

    const clampedPaid = Math.min(amount_paid, amount_due);
    const status = computeFeeStatus(amount_due, clampedPaid);

    const result = db
      .prepare(
        `INSERT INTO fee_records
         (student_id, semester, fee_head, description, amount_due, amount_paid, due_date, status, receipt_ref, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?)`
      )
      .run(
        student_id,
        semester,
        fee_head,
        description || `${fee_head} Fee (Demo)`,
        amount_due,
        clampedPaid,
        due_date,
        status,
        clampedPaid > 0 ? new Date().toISOString().slice(0, 10) : null
      );

    const id = Number(result.lastInsertRowid);
    if (clampedPaid > 0) {
      db.prepare('UPDATE fee_records SET receipt_ref = ? WHERE id = ?').run(
        generateMockReceiptRef(id),
        id
      );
    }

    const record = toPlain(
      db
        .prepare(
          `SELECT f.*, u.reg_number, u.full_name, d.code AS department_code
           FROM fee_records f
           JOIN users u ON f.student_id = u.id
           LEFT JOIN departments d ON u.department_id = d.id
           WHERE f.id = ?`
        )
        .get(id)
    );

    res.status(201).json({ fee: record });
  })
);

// Update total paid amount (demo payment recording by Admin)
router.put(
  '/:id/payment',
  requireRoles('admin'),
  validateBody(recordPaymentSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = toPlain(db.prepare('SELECT * FROM fee_records WHERE id = ?').get(id));
    if (!existing) throw new AppError(404, 'Fee record not found.');

    if (req.body.amount_paid > existing.amount_due) {
      throw new AppError(400, `Paid amount cannot exceed amount due (${existing.amount_due}).`);
    }

    const status = computeFeeStatus(existing.amount_due, req.body.amount_paid);
    const receiptRef =
      req.body.amount_paid > 0
        ? existing.receipt_ref || generateMockReceiptRef(id)
        : '';
    const paidAt = req.body.amount_paid > 0 ? new Date().toISOString().slice(0, 10) : null;

    db.prepare(
      `UPDATE fee_records
       SET amount_paid = ?, status = ?, receipt_ref = ?, paid_at = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(req.body.amount_paid, status, receiptRef, paidAt, id);

    const updated = toPlain(
      db
        .prepare(
          `SELECT f.*, u.reg_number, u.full_name, d.code AS department_code
           FROM fee_records f
           JOIN users u ON f.student_id = u.id
           LEFT JOIN departments d ON u.department_id = d.id
           WHERE f.id = ?`
        )
        .get(id)
    );

    res.json({
      message: 'Demo payment record updated (synthetic reference only).',
      fee: updated,
    });
  })
);

router.delete(
  '/:id',
  requireRoles('admin'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM fee_records WHERE id = ?').get(id);
    if (!existing) throw new AppError(404, 'Fee record not found.');
    db.prepare('DELETE FROM fee_records WHERE id = ?').run(id);
    res.json({ message: 'Fee record deleted successfully.' });
  })
);

module.exports = router;
