import { body } from "express-validator";
import xss from "xss";

const sanitizeContent = (value) => xss(value);

export const createPostValidator = [
  body("content")
    .trim()
    .customSanitizer(sanitizeContent)
    .notEmpty()
    .withMessage("Content is required.")
    .isLength({ max: 50 })
    .withMessage("Content cannot exceed 50 characters."),
  body("mediaUrls")
    .optional()
    .isArray({ max: 4 })
    .withMessage("A post can have at most 4 media items."),
];

export const updatePostValidator = [
  body("content")
    .trim()
    .customSanitizer(sanitizeContent)
    .notEmpty()
    .withMessage("Content is required.")
    .isLength({ max: 50 })
    .withMessage("Content cannot exceed 50 characters."),
];
