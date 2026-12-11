const ApplicantNotification = require('../Models/applicantNotification');

const notifyApplicants = async (applicantIds, { type, title, message }) => {
  if (!applicantIds.length) {
    return;
  }

  await ApplicantNotification.insertMany(
    applicantIds.map((applicantId) => ({ applicantId, type, title, message })),
  );
};

module.exports = { notifyApplicants };
