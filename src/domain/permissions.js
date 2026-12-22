/* domain/permissions: the one place that decides what the signed-in account may do.
   Call can() inside every action, not only to hide buttons. A backend will check the same permission names. */
import { PERMISSIONS, ROLES } from '../config/roles.js';
import { ROLE } from '../data/session.js';

/* own keys only: a name such as 'constructor' or 'toString' (say, typed into sessionStorage) is not an account
   type or a permission, and must not reach the object's built-in properties */
const own = (o, k) => typeof k == 'string' && Object.prototype.hasOwnProperty.call(o, k);

/** is this one of the account types in config/roles.js? */
export const isRole = (r) => own(ROLES, r);

/** may this account do it? e.g. can('money') */
export const can = (what, role = ROLE) => own(PERMISSIONS, what) && PERMISSIONS[what].includes(role);

/** may this account open the page? */
export const canSee = (view, role = ROLE) => {
  const v = (isRole(role) ? ROLES[role] : ROLES.staff).v;
  return v == '*' || v.includes(view);
};
