import { Router } from "express";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";
import { verifyJWT, optionalJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

import {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUserProfile,
    getUserProfile,
    updateMyProfile,
    getUserPosts,
} from "../controllers/user.controller.js";

const router = Router();

// public
router.route("/register").post(
    rateLimit(10),
    upload.fields([
        {
            name: "avatar",
            maxCount: 1
        }
    ]),
    registerUser);
    
// public
router.route("/login").post(rateLimit(20), loginUser);

// auth
router.route("/logout").post(verifyJWT, logoutUser);

// auth !- in use
router.route("/me").get(verifyJWT, getCurrentUserProfile);

// public
router.route("/:userId").get(optionalJWT, getUserProfile);

// auth update profile
router.route("/me").patch(verifyJWT, rateLimit(20), upload.fields([{ name: "avatar", maxCount: 1 }]), updateMyProfile);

// public - public posts only
router.route("/:userId/posts").get(optionalJWT, getUserPosts);

export default router;