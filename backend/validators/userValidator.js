import { body } from "express-validator";

const strongPassword = body("password")
  .isLength({ min: 8 })
  .withMessage("Password must be at least 8 characters.")
  .matches(/[a-z]/)
  .withMessage("Password must include a lowercase letter.")
  .matches(/[A-Z]/)
  .withMessage("Password must include an uppercase letter.")
  .matches(/[0-9]/)
  .withMessage("Password must include a number.")
  .matches(/[^A-Za-z0-9]/)
  .withMessage("Password must include a special character.");

const strongNewPassword = body("newPassword")
  .isLength({ min: 8 })
  .withMessage("New password must be at least 8 characters.")
  .matches(/[a-z]/)
  .withMessage("New password must include a lowercase letter.")
  .matches(/[A-Z]/)
  .withMessage("New password must include an uppercase letter.")
  .matches(/[0-9]/)
  .withMessage("New password must include a number.")
  .matches(/[^A-Za-z0-9]/)
  .withMessage("New password must include a special character.");

export const registerValidator = [
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("A valid email is required."),
  body("username")
    .trim()
    .isLength({ min: 3, max: 20 })
    .matches(/^[A-Za-z]+$/)
    .withMessage("Username must be 3-20 letters only (A-Z)."),
  strongPassword,
  body("displayName")
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage("Display name too long.")
    .matches(/^[A-Za-z\s]+$/)
    .withMessage("Display name must contain letters only."),
];

export const loginValidator = [
  body("email").isEmail().normalizeEmail().withMessage("A valid email is required."),
  body("password").notEmpty().withMessage("Password is required."),
];

export const changePasswordValidator = [
  body("currentPassword").notEmpty().withMessage("Current password is required."),
  strongNewPassword,
];

export const forgotPasswordValidator = [
  body("email").isEmail().normalizeEmail().withMessage("A valid email is required."),
];

export const resetPasswordValidator = [
  body("token").notEmpty().withMessage("Reset token is required."),
  strongNewPassword,
];
