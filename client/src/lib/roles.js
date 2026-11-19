// Which portal a user sees. Admins get the recruiter tools plus the admin console.
export const isRecruiter = (user) => user?.role === "recruiter" || user?.role === "admin";
export const isAdmin = (user) => user?.role === "admin";
export const isCollege = (user) => user?.role === "college";
export const isMentor = (user) => user?.role === "mentor";

/** "recruiter" | "college" | "mentor" | "student" */
export function portalOf(user) {
  if (isRecruiter(user)) return "recruiter";
  if (isCollege(user)) return "college";
  if (isMentor(user)) return "mentor";
  return "student";
}
