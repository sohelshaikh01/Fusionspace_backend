import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, paginate, PUBLIC_USER } from "../utils/helpers.js";
import { Community } from "../models/community.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const findCommunity = async (communityId) => {
    assertId(communityId, "community ID");
    const community = await Community.findById(communityId);
    if (!community) throw new ApiError(404, "Community not found");
    return community;
};

const joinCommunity = asyncHandler(async (req, res) => {
    const { _id } = await findCommunity(req.params.communityId);
    await Community.updateOne({ _id }, { $addToSet: { members: req.user._id } });
    ok(res, {}, "Joined community");
});

const leaveCommunity = asyncHandler(async (req, res) => {
    const community = await findCommunity(req.params.communityId);
    if (community.ownerId.equals(req.user._id)) throw new ApiError(403, "The owner cannot leave the community");
    const { modifiedCount } = await Community.updateOne({ _id: community._id }, { $pull: { members: req.user._id } });
    if (!modifiedCount) throw new ApiError(400, "You are not a member of this community");
    ok(res, {}, "Left community");
});

const getCommunityMembers = asyncHandler(async (req, res) => {
    const community = await findCommunity(req.params.communityId);
    const { skip, limit } = paginate(req.query, 50);
    community.members = community.members.slice(skip, skip + limit);
    await community.populate("members", PUBLIC_USER);
    ok(res, community.members, "Members fetched");
});

export { joinCommunity, leaveCommunity, getCommunityMembers };
