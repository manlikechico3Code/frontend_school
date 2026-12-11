const Admission = require('../Models/admission');
const StaffTeachingPlan = require('../Models/staffTeachingPlan');

const getApplicantSchemeOfWork = async (req, res, next) => {
  try {
    const admission = await Admission.findById(req.applicantId).select('status course').lean();
    if (!admission) {
      return res.status(401).json({ message: 'Applicant account not found.' });
    }

    const isSchoolClass = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']
      .includes(admission.course);
    if (admission.status !== 'approved' || !isSchoolClass) {
      return res.json({ approved: false, schoolClass: admission.course, plans: [] });
    }

    const plans = await StaffTeachingPlan.find({
      schoolClass: admission.course,
      publishedAt: { $type: 'date' },
    })
      .select('subject schoolClass term publishedTopics publishedAt staffId')
      .populate({ path: 'staffId', select: 'name' })
      .sort({ subject: 1, term: 1, publishedAt: -1 })
      .lean();

    return res.json({
      approved: true,
      schoolClass: admission.course,
      plans: plans.map((plan) => ({
        subject: plan.subject,
        schoolClass: plan.schoolClass,
        term: plan.term,
        topics: plan.publishedTopics || [],
        publishedAt: plan.publishedAt,
        teacherName: plan.staffId?.name || '',
      })),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getApplicantSchemeOfWork };
