import express from "express";
import {
  createPost,
  getPosts,
  getPostById,
  updatePost,
  deletePost,
  getPostCostInfo,
} from "../controllers/postController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validation.js";
import { createPostValidator, updatePostValidator } from "../validators/postValidator.js";

const router = express.Router();

router.post("/", authenticate, createPostValidator, validate, createPost);
router.get("/", optionalAuth, getPosts);
router.get("/cost-info", authenticate, getPostCostInfo);
router.get("/:id", optionalAuth, getPostById);
router.put("/:id", authenticate, updatePostValidator, validate, updatePost);
router.delete("/:id", authenticate, deletePost);

export default router;
