import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, paginate, PUBLIC_USER } from "../utils/helpers.js";
import { Follow } from "../models/follows.models.js";
import { User } from "../models/user.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const followUser = asyncHandler(async (req, res) => {
    const followerId = req.user._id;
    const { userId: followingId } = req.params;
    assertId(followingId, "user ID");
    if (followerId.equals(followingId)) throw new ApiError(400, "You cannot follow yourself");
    if (!(await User.exists({ _id: followingId }))) throw new ApiError(404, "User not found");
    // upsert: a double click never creates a second row
    await Follow.updateOne({ followerId, followingId }, {}, { upsert: true });
    ok(res, {}, "User followed");
});

const unfollowUser = asyncHandler(async (req, res) => {
    assertId(req.params.userId, "user ID");
    await Follow.deleteOne({ followerId: req.user._id, followingId: req.params.userId });
    ok(res, {}, "User unfollowed");
});

const listFollows = (matchField, userField) => asyncHandler(async (req, res) => {
    assertId(req.params.userId, "user ID");
    const { skip, limit } = paginate(req.query, 50);
    const rows = await Follow.find({ [matchField]: req.params.userId })
        .sort({ createdAt: -1 }).skip(skip).limit(limit)
        .populate(userField, PUBLIC_USER).lean();
    ok(res, rows.map((row) => row[userField]).filter(Boolean), "List fetched");
});

const getFollowers = listFollows("followingId", "followerId");
const getFollowing = listFollows("followerId", "followingId");

export { followUser, unfollowUser, getFollowers, getFollowing };
