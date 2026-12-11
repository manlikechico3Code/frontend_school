const Admission = require('../Models/admission');
const FeePayment = require('../Models/feePayment');
const SchoolFee = require('../Models/schoolFee');
const { notifyApplicants } = require('../utils/applicantNotifications');

const isValidObjectId = (value) => /^[a-f\d]{24}$/i.test(value || '');

const getReceiptContentType = (buffer) => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  return '';
};

const submitFeeReceipt = async (req, res, next) => {
  if (!isValidObjectId(req.params.feeId)) {
    return res.status(400).json({ message: 'Provide a valid fee.' });
  }
  if (!req.file) {
    return res.status(400).json({ message: 'Choose a teller receipt to upload.' });
  }

  const receiptContentType = getReceiptContentType(req.file.buffer);
  if (!receiptContentType || req.file.mimetype !== receiptContentType) {
    return res.status(400).json({ message: 'The uploaded file must be a valid JPG, PNG, or PDF receipt.' });
  }

  try {
    const [applicant, fee] = await Promise.all([
      Admission.findById(req.applicantId).select('status course').lean(),
      SchoolFee.findOne({ _id: req.params.feeId, status: 'published' }).select('title classes').lean(),
    ]);

    if (!applicant || applicant.status !== 'approved') {
      return res.status(403).json({ message: 'Only approved students can submit fee receipts.' });
    }
    if (!fee || !fee.classes.includes(applicant.course)) {
      return res.status(404).json({ message: 'This fee is not published for your class.' });
    }
    const submittedAt = new Date();
    const payment = await FeePayment.findOneAndUpdate(
      {
        applicantId: req.applicantId,
        feeId: req.params.feeId,
        status: { $ne: 'confirmed' },
      },
      {
        $set: {
          receipt: req.file.buffer,
          receiptContentType,
          status: 'pending',
          reviewNote: '',
          submittedAt,
          reviewedAt: null,
        },
        $setOnInsert: { applicantId: req.applicantId, feeId: req.params.feeId },
      },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).select('-receipt');

    return res.status(201).json({
      message: 'Teller receipt uploaded and sent to the administrator for review.',
      payment: {
        feeId: payment.feeId,
        status: payment.status,
        reviewNote: payment.reviewNote,
        submittedAt: payment.submittedAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      try {
        const confirmedPayment = await FeePayment.exists({
          applicantId: req.applicantId,
          feeId: req.params.feeId,
          status: 'confirmed',
        });
        return res.status(409).json({
          message: confirmedPayment
            ? 'This fee payment has already been confirmed.'
            : 'A receipt was submitted at the same time. Refresh the Fees page and try again.',
        });
      } catch (lookupError) {
        return next(lookupError);
      }
    }
    return next(error);
  }
};

const getAdminFeeReceipts = async (_req, res, next) => {
  try {
    const receipts = await FeePayment.find()
      .select('applicantId feeId receiptContentType status reviewNote submittedAt reviewedAt')
      .populate({ path: 'applicantId', select: 'name email course' })
      .populate({ path: 'feeId', select: 'title amount classes' })
      .sort({ submittedAt: -1 })
      .limit(200)
      .lean();
    return res.json({ receipts });
  } catch (error) {
    return next(error);
  }
};

const getAdminFeeReceiptFile = async (req, res, next) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid receipt.' });
  }

  try {
    const payment = await FeePayment.findById(req.params.id)
      .select('+receipt receiptContentType');
    if (!payment?.receipt || !payment.receiptContentType) {
      return res.status(404).json({ message: 'Receipt not found.' });
    }
    res.set('Cache-Control', 'private, no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.type(payment.receiptContentType);
    const extension = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'application/pdf': 'pdf',
    }[payment.receiptContentType];
    res.attachment(`fee-receipt.${extension}`);
    return res.send(payment.receipt);
  } catch (error) {
    return next(error);
  }
};

const reviewFeeReceipt = async (req, res, next) => {
  const status = req.body?.status;
  const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim() : '';
  if (!['confirmed', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Receipt status must be confirmed or rejected.' });
  }
  if (reviewNote.length > 500 || (status === 'rejected' && !reviewNote)) {
    return res.status(400).json({
      message: 'Provide a rejection reason of 500 characters or fewer.',
    });
  }
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid receipt.' });
  }

  try {
    const payment = await FeePayment.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status, reviewNote, reviewedAt: new Date() } },
      { returnDocument: 'after', runValidators: true },
    ).populate({ path: 'feeId', select: 'title' });
    if (!payment) {
      return res.status(404).json({ message: 'Pending receipt not found.' });
    }

    const feeTitle = payment.feeId?.title || 'school fee';
    await notifyApplicants([payment.applicantId], {
      type: 'fee',
      title: status === 'confirmed' ? 'Fee payment confirmed' : 'Fee receipt needs attention',
      message: status === 'confirmed'
        ? `Your teller receipt for ${feeTitle} has been reviewed and the payment confirmed.`
        : `Your teller receipt for ${feeTitle} was not accepted. ${reviewNote} You can upload a corrected receipt from Fees.`,
    });

    return res.json({
      message: status === 'confirmed' ? 'Receipt confirmed.' : 'Receipt rejected and student notified.',
      payment: {
        id: payment._id,
        status: payment.status,
        reviewNote: payment.reviewNote,
        reviewedAt: payment.reviewedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAdminFeeReceiptFile,
  getAdminFeeReceipts,
  reviewFeeReceipt,
  submitFeeReceipt,
};
