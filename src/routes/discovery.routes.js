import { Router } from "express";
import {
    feed,
    exploreFeed,
    trending,
    getSearch
} from "../controllers/discovery.controller.js";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// sort used in front
// auth following + communities posts
router.route("/feed").get(verifyJWT, feed);

// public + post / comm
router.route("/explore").get(verifyJWT, exploreFeed);

// public most liked
router.route("/trending").get(rateLimit(100), trending);

// public
router.route("/search").post(rateLimit(100), getSearch);

export default router;