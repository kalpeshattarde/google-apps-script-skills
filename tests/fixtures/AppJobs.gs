/**
 * Test fixture: a project file that declares job types and is loaded BEFORE
 * Jobs.gs, proving APP_JOB_HANDLERS does not depend on file order.
 */
const APP_JOB_HANDLERS = {
  countToThree: {
    clientCanStart: true,
    init: () => ({ cursor: '0', total: 3 }),
    step: (job) => {
      const next = Number(job.cursor || 0) + 1;
      return { cursor: String(next), processed: 1, done: next >= 3, message: 'Counted ' + next };
    }
  }
};
