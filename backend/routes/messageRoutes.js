import express from "express";
import { authenticate } from "../middleware/auth.js";
import { getConversations, getMessagesWithUser, sendMessage } from "../controllers/messageController.js";

const router = express.Router();

router.get("/conversations", authenticate, getConversations);
router.get("/with/:userId", authenticate, getMessagesWithUser);
router.post("/", authenticate, sendMessage);

export default router;
