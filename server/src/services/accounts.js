import { bump } from "./cache.js";
import Project from "../models/Project.js";
import Pipeline from "../models/Pipeline.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import Mentorship from "../models/Mentorship.js";
import Goal from "../models/Goal.js";
import Feedback from "../models/Feedback.js";
import Interview from "../models/Interview.js";
import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import Attempt from "../models/Attempt.js";
import BankProgress from "../models/BankProgress.js";
import Quiz from "../models/Quiz.js";
import LoginLink from "../models/LoginLink.js";

// Everything that belongs to (or points at) a user, removed when the account is deleted
export async function deleteUserData(user) {
  const id = user._id;
  const either = (a, b) => ({ $or: [{ [a]: id }, { [b]: id }] });
  await Promise.all([
    Project.deleteMany({ user: id }),
    Interview.deleteMany({ user: id }),
    Quiz.deleteMany({ user: id }),
    Attempt.deleteMany({ user: id }),
    Activity.deleteMany({ user: id }),
    BankProgress.deleteMany({ user: id }),
    Application.deleteMany(either("student", "recruiter")),
    LoginLink.deleteMany({ email: user.email }),
    Pipeline.deleteMany(either("candidate", "recruiter")),
    Job.deleteMany({ recruiter: id }).then(() => bump("openings")),
    Mentorship.deleteMany(either("student", "mentor")),
    Goal.deleteMany(either("student", "mentor")),
    Feedback.deleteMany(either("student", "mentor")),
    user.role === "college" ? User.updateMany({ college: id }, { $set: { college: null }, $unset: { collegeLinkedAt: 1 } }) : null,
  ]);
}
