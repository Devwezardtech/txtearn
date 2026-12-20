import { body } from "express-validator";

export const registerValidator = [
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("A valid email is required."),
  body("username")
    .trim()
    .isLength({ min: 3, max: 20 })
    .isAlphanumeric("en-US", { ignore: "_" })
    .withMessage("Username must be 3-20 characters (letters, numbers, underscores)."),
  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters."),
  body("displayName").optional().trim().isLength({ max: 50 }).withMessage("Display name too long."),
];

export const loginValidator = [
  body("email").isEmail().normalizeEmail().withMessage("A valid email is required."),
  body("password").notEmpty().withMessage("Password is required."),
];

export const changePasswordValidator = [
  body("currentPassword").notEmpty().withMessage("Current password is required."),
  body("newPassword").isLength({ min: 8 }).withMessage("New password must be at least 8 characters."),
];

export const forgotPasswordValidator = [
  body("email").isEmail().normalizeEmail().withMessage("A valid email is required."),
];

export const resetPasswordValidator = [
  body("token").notEmpty().withMessage("Reset token is required."),
  body("newPassword").isLength({ min: 8 }).withMessage("New password must be at least 8 characters."),
];
