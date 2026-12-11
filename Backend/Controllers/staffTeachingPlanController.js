const StaffAccount = require('../Models/staffAccount');
const StaffTeachingPlan = require('../Models/staffTeachingPlan');

const allowedTerms = ['First Term', 'Second Term', 'Third Term'];
const allowedClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];

const getStaffTeachingPlans = async (req, res, next) => {
  try {
    const plans = await StaffTeachingPlan.find({ staffId: req.staffId })
      .select('subject schoolClass term topics publishedTopics publishedAt updatedAt')
      .sort({ schoolClass: 1, subject: 1, term: 1 })
      .lean();
    return res.json({ plans });
  } catch (error) {
    return next(error);
  }
};

const saveStaffTeachingPlan = async (req, res, next) => {
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const schoolClass = req.body?.schoolClass;
  const term = req.body?.term;
  const topics = req.body?.topics;

  if (
    !subject ||
    subject.length > 100 ||
    !allowedClasses.includes(schoolClass) ||
    !allowedTerms.includes(term) ||
    !Array.isArray(topics) ||
    topics.length > 60 ||
    topics.some((topic) => typeof topic !== 'string' || topic.trim().length > 200)
  ) {
    return res.status(400).json({
      message: 'Provide an assigned subject and class, a valid term, and up to 60 topics of 200 characters or fewer.',
    });
  }

  const normalizedTopics = topics.map((topic) => topic.trim()).filter(Boolean);

  try {
    const staff = await StaffAccount.findById(req.staffId).select('subjects classes').lean();
    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }
    if (!staff.subjects.includes(subject) || !staff.classes.includes(schoolClass)) {
      return res.status(403).json({
        message: 'You can only create teaching plans for your assigned subjects and classes.',
      });
    }

    const filter = { staffId: req.staffId, subject, schoolClass, term };
    let plan = await StaffTeachingPlan.findOneAndUpdate(
      filter,
      { $set: { topics: normalizedTopics } },
      { returnDocument: 'after', runValidators: true },
    );

    if (!plan) {
      try {
        plan = await StaffTeachingPlan.create({ ...filter, topics: normalizedTopics });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
        plan = await StaffTeachingPlan.findOneAndUpdate(
          filter,
          { $set: { topics: normalizedTopics } },
          { returnDocument: 'after', runValidators: true },
        );
      }
    }

    return res.json({
      message: 'Teaching plan saved.',
      plan: {
        id: plan._id,
        subject: plan.subject,
        schoolClass: plan.schoolClass,
        term: plan.term,
        topics: plan.topics,
        publishedTopics: plan.publishedTopics || [],
        publishedAt: plan.publishedAt,
        updatedAt: plan.updatedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const publishStaffTeachingPlan = async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid teaching plan.' });
  }
  const schoolClass = req.body?.schoolClass;
  if (!allowedClasses.includes(schoolClass)) {
    return res.status(400).json({ message: 'Choose a valid class to publish this Scheme of Work to.' });
  }

  try {
    const plan = await StaffTeachingPlan.findOne({
      _id: req.params.id,
      staffId: req.staffId,
    });
    if (!plan) {
      return res.status(404).json({ message: 'Teaching plan not found.' });
    }
    if (!plan.topics?.length) {
      return res.status(400).json({ message: 'Add at least one topic before publishing this Scheme of Work.' });
    }

    const staff = await StaffAccount.findById(req.staffId).select('subjects classes').lean();
    if (
      !staff ||
      !staff.subjects.includes(plan.subject)
    ) {
      return res.status(403).json({
        message: 'You can only publish schemes for subjects assigned to you.',
      });
    }

    const publishAt = new Date();
    const target = {
      staffId: req.staffId,
      subject: plan.subject,
      schoolClass,
      term: plan.term,
    };
    const publishUpdate = {
      $set: {
        topics: plan.topics,
        publishedTopics: plan.topics,
        publishedAt: publishAt,
      },
    };
    let publishedPlan;
    try {
      publishedPlan = await StaffTeachingPlan.findOneAndUpdate(
        target,
        publishUpdate,
        { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
      publishedPlan = await StaffTeachingPlan.findOneAndUpdate(
        target,
        publishUpdate,
        { returnDocument: 'after', runValidators: true },
      );
    }

    return res.json({
      message: `Scheme of Work for ${schoolClass} published to students.`,
      plan: {
        id: publishedPlan._id,
        subject: publishedPlan.subject,
        schoolClass: publishedPlan.schoolClass,
        term: publishedPlan.term,
        topics: publishedPlan.topics,
        publishedTopics: publishedPlan.publishedTopics,
        publishedAt: publishedPlan.publishedAt,
        updatedAt: publishedPlan.updatedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteStaffTeachingPlan = async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Provide a valid Scheme of Work.' });
  }

  try {
    const plan = await StaffTeachingPlan.findOneAndDelete({
      _id: req.params.id,
      staffId: req.staffId,
    });
    if (!plan) {
      return res.status(404).json({ message: 'Scheme of Work not found.' });
    }

    return res.json({
      message: `Scheme of Work for ${plan.schoolClass} deleted.`,
      plan: {
        subject: plan.subject,
        schoolClass: plan.schoolClass,
        term: plan.term,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  deleteStaffTeachingPlan,
  getStaffTeachingPlans,
  publishStaffTeachingPlan,
  saveStaffTeachingPlan,
};
