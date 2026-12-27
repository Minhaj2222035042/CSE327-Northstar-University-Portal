const { requireCondition } = require("../validators/input");

function authorize(user, role, targetId = user.id) {
  requireCondition(user.role === "Admin" || (user.role === role && user.id === targetId), "Permission denied.", 403);
}

module.exports = { authorize };
