// Which portal a user sees. Admins get the recruiter tools plus the admin console.
export const isRecruiter = (user) => user?.role === "recruiter" || user?.role === "admin";
export const isAdmin = (user) => user?.role === "admin";
