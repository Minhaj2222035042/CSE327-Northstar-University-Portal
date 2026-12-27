const db = require("../config/db");
const { transaction } = require("../repositories/transaction");
const { audit } = require("../activity");

function mutation(handler) {
  return async (req, res) => {
    try {
      const result = await transaction(connection => handler(connection, {
        user: req.user, params: req.params, body: req.body,
      }));
      res.json({ success: true, ...result });
    } catch (error) {
      const actions = {
        "/sections/:sectionId/attendance":"Attendance submission",
        "/sections/:sectionId/grades":req.body?.publish === true ? "Grade publication" : "Grade draft",
        "/students/me/payments":"Student payment submission",
        "/profiles/me":"Profile update",
        "/admin/student-payments/:paymentId":"Payment review",
        "/admin/directory/:directory/:id":"Directory change",
        "/admin/directory/:directory/:id/account":"Account status change",
        "/admin/sections":"Section change",
        "/admin/sections/:sectionId":"Section assignment or status change",
        "/registrations":"Enrollment",
        "/registrations/:sectionId/drop":"Course drop",
      };
      const action=actions[req.route.path];
      if (action && error.status >= 400 && error.status < 500) {
        await audit(db,req.user,{action,type:"Request",status:"Failed"})
          .catch(()=>console.error("Failed request audit unavailable"));
      }
      throw error;
    }
  };
}

module.exports = { mutation };
