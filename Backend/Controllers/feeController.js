const Admission = require('../Models/admission');
const FeePayment = require('../Models/feePayment');
const SchoolFee = require('../Models/schoolFee');
const SchoolFeeSettings = require('../Models/schoolFeeSettings');
const { notifyApplicants } = require('../utils/applicantNotifications');

const validClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];

const normalizeFeeInput = (body) => {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const amount = typeof body?.amount === 'number' ? body.amount : Number(body?.amount);
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const classes = Array.isArray(body?.classes) ? [...new Set(body.classes)] : [];

  if (
    !title ||
    title.length > 100 ||
    !Number.isFinite(amount) ||
    amount < 0.01 ||
    amount > 1000000000 ||
    Math.abs(Math.round(amount * 100) - amount * 100) > 0.0000001 ||
    description.length > 500 ||
    classes.length === 0 ||
    classes.some((schoolClass) => !validClasses.includes(schoolClass))
  ) {
    return null;
  }

  return { title, amount, description, classes };
};

const serializeAccount = (account) => (account
  ? {
      bankName: account.bankName,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
    }
  : null);

const getAdminFees = async (_req, res, next) => {
  try {
    const [fees, account] = await Promise.all([
      SchoolFee.find().sort({ createdAt: -1 }).lean(),
      SchoolFeeSettings.findOne({ key: 'school-fees' }).lean(),
    ]);
    return res.json({ fees, account: serializeAccount(account) });
  } catch (error) {
    return next(error);
  }
};

const saveFeeAccount = async (req, res, next) => {
  const bankName = typeof req.body?.bankName === 'string' ? req.body.bankName.trim() : '';
  const accountName = typeof req.body?.accountName === 'string' ? req.body.accountName.trim() : '';
  const accountNumber = typeof req.body?.accountNumber === 'string'
    ? req.body.accountNumber.trim()
    : '';

  if (
    !bankName ||
    bankName.length > 100 ||
    !accountName ||
    accountName.length > 100 ||
    !/^\d{6,20}$/.test(accountNumber)
  ) {
    return res.status(400).json({
      message: 'Provide a bank name, account name, and account number containing 6 to 20 digits.',
    });
  }

  try {
    const account = await SchoolFeeSettings.findOneAndUpdate(
      { key: 'school-fees' },
      { $set: { bankName, accountName, accountNumber } },
      { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    return res.json({ message: 'Shared fee payment account saved.', account: serializeAccount(account) });
  } catch (error) {
    return next(error);
  }
};

const getEligibleApplicants = async (classes) => {
  const applicants = await Admission.find({
    status: 'approved',
    course: { $in: classes },
  }, '_id').lean();
  return applicants.map((applicant) => applicant._id);
};

const publishFeeToStudents = async (fee) => {
  const applicantIds = await getEligibleApplicants(fee.classes);
  await notifyApplicants(applicantIds, {
    type: 'fee',
    title: `New fee published: ${fee.title}`,
    message: `A fee of ₦${fee.amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} has been published for your class. Check Fees in your student dashboard for payment details.`,
  });
};

const createFee = async (req, res, next) => {
  const feeInput = normalizeFeeInput(req.body);
  const publish = req.body?.publish === true;
  if (!feeInput) {
    return res.status(400).json({
      message: 'Provide a fee name, valid amount, and at least one valid class.',
    });
  }

  try {
    if (publish && !(await SchoolFeeSettings.exists({ key: 'school-fees' }))) {
      return res.status(400).json({ message: 'Save the shared bank account before publishing fees.' });
    }

    const fee = await SchoolFee.create({
      ...feeInput,
      status: publish ? 'published' : 'draft',
      publishedAt: publish ? new Date() : null,
    });
    if (publish) {
      await publishFeeToStudents(fee);
    }

    return res.status(201).json({
      message: publish ? 'Fee published to the selected classes.' : 'Fee draft saved.',
      fee,
    });
  } catch (error) {
    return next(error);
  }
};

const updateDraftFee = async (req, res, next) => {
  const feeInput = normalizeFeeInput(req.body);
  if (!feeInput) {
    return res.status(400).json({
      message: 'Provide a fee name, valid amount, and at least one valid class.',
    });
  }
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid fee.' });
  }

  try {
    const fee = await SchoolFee.findOneAndUpdate(
      { _id: req.params.id, status: 'draft' },
      { $set: feeInput },
      { returnDocument: 'after', runValidators: true },
    );
    if (!fee) {
      return res.status(404).json({ message: 'Draft fee not found.' });
    }
    return res.json({ message: 'Fee draft updated.', fee });
  } catch (error) {
    return next(error);
  }
};

const publishDraftFee = async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid fee.' });
  }

  try {
    if (!(await SchoolFeeSettings.exists({ key: 'school-fees' }))) {
      return res.status(400).json({ message: 'Save the shared bank account before publishing fees.' });
    }

    const fee = await SchoolFee.findOneAndUpdate(
      { _id: req.params.id, status: 'draft' },
      { $set: { status: 'published', publishedAt: new Date() } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!fee) {
      return res.status(404).json({ message: 'Draft fee not found.' });
    }

    await publishFeeToStudents(fee);
    return res.json({ message: 'Fee published to the selected classes.', fee });
  } catch (error) {
    return next(error);
  }
};

const deleteDraftFee = async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid fee.' });
  }

  try {
    const fee = await SchoolFee.findOneAndDelete({ _id: req.params.id, status: 'draft' });
    if (!fee) {
      return res.status(404).json({ message: 'Draft fee not found.' });
    }
    return res.json({ message: 'Fee draft deleted.' });
  } catch (error) {
    return next(error);
  }
};

const archiveFee = async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid fee.' });
  }

  try {
    const fee = await SchoolFee.findOneAndUpdate(
      { _id: req.params.id, status: 'published' },
      { $set: { status: 'archived' } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!fee) {
      return res.status(404).json({ message: 'Published fee not found.' });
    }

    const applicantIds = await getEligibleApplicants(fee.classes);
    await notifyApplicants(applicantIds, {
      type: 'fee',
      title: `Fee announcement withdrawn: ${fee.title}`,
      message: `The school has withdrawn the ${fee.title} fee announcement. Check the Fees section for current payment information.`,
    });
    return res.json({ message: 'Fee announcement withdrawn from students.', fee });
  } catch (error) {
    return next(error);
  }
};

const getApplicantFees = async (req, res, next) => {
  try {
    const applicant = await Admission.findById(req.applicantId).select('status course').lean();
    if (!applicant) {
      return res.status(401).json({ message: 'Applicant account not found.' });
    }
    if (applicant.status !== 'approved') {
      return res.json({ approved: false, fees: [], account: null });
    }

    const fees = await SchoolFee.find({ status: 'published', classes: applicant.course })
      .sort({ publishedAt: -1 })
      .lean();
    const [account, payments] = await Promise.all([
      SchoolFeeSettings.findOne({ key: 'school-fees' }).lean(),
      fees.length
        ? FeePayment.find({
            applicantId: req.applicantId,
            feeId: { $in: fees.map((fee) => fee._id) },
          }).select('feeId status reviewNote submittedAt reviewedAt').lean()
        : [],
    ]);

    return res.json({
      approved: true,
      fees,
      account: fees.length ? serializeAccount(account) : null,
      payments: payments.map((payment) => ({
        feeId: payment.feeId.toString(),
        status: payment.status,
        reviewNote: payment.reviewNote,
        submittedAt: payment.submittedAt,
        reviewedAt: payment.reviewedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  archiveFee,
  createFee,
  deleteDraftFee,
  getAdminFees,
  getApplicantFees,
  publishDraftFee,
  saveFeeAccount,
  updateDraftFee,
};
