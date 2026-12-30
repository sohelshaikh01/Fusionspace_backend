import { Router } from "express";
import {
    // replyComment,
    createComment,
    getComments,
    editComment,
    deleteComment
} from "../controllers/comment.controller.js";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";
import { verifyJWT, optionalJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// auth
router.route("/:postId").post(verifyJWT, rateLimit(60), createComment);

// public
router.route("/:postId").get(optionalJWT, getComments);

// auth owner only
router.route("/:commentId").patch(verifyJWT, editComment);

// auth owner only
router.route("/:commentId").delete(verifyJWT, deleteComment);

// auth
// router.route("/:commentId/reply").post(replyComment);

export default router;