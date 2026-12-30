import { Router } from "express";
import {
    createCommunity,
    getMyCommunity,
    getCommunity,
    getCommunityPosts,
    updateCommunity,
    deleteCommunity
} from "../controllers/community.controller.js";
import isCommunityOwner from "../middlewares/isCommunityOwner.js";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";

import { verifyJWT, optionalJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

const avatarUpload = upload.fields([{ name: "avatarFile", maxCount: 1 }]);

router.route("/")
    .post(verifyJWT, rateLimit(10), avatarUpload, createCommunity)
    .get(verifyJWT, getMyCommunity);

// guests can view; private posts are filtered in the controller
router.route("/:communityId").get(optionalJWT, getCommunity);
router.route("/:communityId/posts").get(optionalJWT, getCommunityPosts);

// owner only
router.route("/:communityId")
    .patch(verifyJWT, isCommunityOwner, avatarUpload, updateCommunity)
    .delete(verifyJWT, isCommunityOwner, deleteCommunity);

export default router;
