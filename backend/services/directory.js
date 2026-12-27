const { requireCondition, text, checkEditMode } = require("../validators/input");
const { authorize } = require("../middleware/authorize");
const { audit } = require("../activity");
const { passwordRecord } = require("./password");
const store = require("../repositories/directory");

const directories = { students: "Student", faculty: "Faculty" };

function contact(value, kind) {
  const normalized = text(value, kind === "email" ? 150 : 30, kind, true);
  const pattern = kind === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/ : /^[+0-9(). -]+$/;
  requireCondition(!normalized || (pattern.test(normalized) && (kind === "email" || /\d/.test(normalized))), `Enter a valid ${kind}.`);
  return normalized || null;
}

async function updateContact(connection, command) {
  requireCondition(["Student", "Faculty"].includes(command.user.role), "Permission denied.", 403);
  const type = command.user.role;
  const body = command.body || {};
  const fields = Object.keys(body);
  requireCondition(fields.length && fields.every(field => ["email", "phone"].includes(field)),
    "Only your email and phone can be changed here.");
  const [profile] = await store.lockContact(connection, [command.user.id], type);
  requireCondition(profile, "University profile not found.", 404);
  const updated = { ...profile };
  for (const field of fields) updated[field] = contact(body[field], field);
  await store.updateContact(connection, [updated.email, updated.phone, command.user.id], type);
  await audit(connection, command.user, { action: "Contact profile updated", type, id: command.user.id, newValue: fields });
}

async function saveProfile(connection, command) {
  authorize(command.user, "Admin");
  const directory = command.params.directory;
  requireCondition(Object.hasOwn(directories, directory), "Directory not found.", 404);
  const type = directories[directory];
  const id = text(command.params.id, 20, "university ID");
  const body = command.body || {};
  const name = text(body.name, 120, "name");
  const email = contact(body.email ?? "", "email");
  const phone = contact(body.phone ?? "", "phone");
  const department = text(body.department ?? "", 100, "department", true) || null;
  const designation = type === "Faculty" ? text(body.designation ?? "", 100, "designation", true) || null : null;
  const [old] = await store.lockProfile(connection, [id], type);
  checkEditMode(body.mode, old);
  const values = [name, email, phone, department];
  if (type === "Faculty") values.push(designation);
  if (old) {
    await store.updateProfile(connection, [...values, id], type);
  } else {
    await store.createProfile(connection, [id, ...values], type);
  }
  if (body.initialPassword) {
    requireCondition(typeof body.initialPassword === "string" && body.initialPassword.length >= 10 && body.initialPassword.length <= 256,
      "Use 10 to 256 characters for the initial password.");
    const { salt, digest } = await passwordRecord(body.initialPassword);
    await store.createAccount(connection, [id,name,type,salt,digest]);
    await audit(connection,command.user,{action:type+" account created",type,id});
  }
  await store.updateAccountName(connection, [name, id, type]);
  await audit(connection, command.user, { action: old ? `${type} updated` : `${type} created`, type, id,
    previousValue: old && { name: old.full_name, department: old.department },
    newValue: { name, department } });
}

async function changeStatus(connection, command) {
  authorize(command.user, "Admin");
  requireCondition(Object.hasOwn(directories, command.params.directory), "Directory not found.", 404);
  const role = directories[command.params.directory];
  const id = text(command.params.id, 20, "university ID");
  const active = command.body?.active;
  requireCondition(typeof active === "boolean", "Specify the account status.");
  const [account] = await store.lockAccount(connection, [id, role]);
  requireCondition(account, "No matching sign-in account exists for this profile.", 404);
  if (Boolean(account.is_active) === active) return;
  await store.setAccountStatus(connection, [active, account.user_id]);
  if (!active) await store.expireSessions(connection, [account.user_id]);
  await audit(connection, command.user, { action: active ? "Account activated" : "Account deactivated", type: role,
    id: account.user_id, previousValue: Boolean(account.is_active), newValue: active });
}

module.exports = { updateContact, saveProfile, changeStatus };
