import { Router } from "express";
import {
    joinCommunity,
    leaveCommunity,
    getCommunityMembers
} from "../controllers/community_members.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// auth 
router.route("/:communityId/joins").post(verifyJWT, joinCommunity);

// auth
router.route("/:communityId/joins").delete(verifyJWT, leaveCommunity);

// auth
router.route("/:communityId/members").get(verifyJWT, getCommunityMembers);

export default router;