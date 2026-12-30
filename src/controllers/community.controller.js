import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, text, paginate, pageInfo, deletePostsCascade, PUBLIC_USER } from "../utils/helpers.js";
import { uploadOnCloudinary, removeFromCloudinary } from "../utils/cloudinary.js";
import { Community } from "../models/community.models.js";
import { Post } from "../models/post.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const checkName = async (value, ownId) => {
    const communityName = text(value, "Community name", 50, 3).toLowerCase();
    if (await Community.exists({ communityName, _id: { $ne: ownId } })) {
        throw new ApiError(409, "A community with this name already exists");
    }
    return communityName;
};

const createCommunity = asyncHandler(async (req, res) => {
    const communityName = await checkName(req.body?.communityName, null);
    const path = req.files?.avatarFile?.[0]?.path;
    if (!path) throw new ApiError(400, "Avatar file is required");
    const avatar = await uploadOnCloudinary(path);
    const community = await Community.create({
        communityName, avatar, ownerId: req.user._id, members: [req.user._id],
    });
    ok(res, community, "Community created", 201);
});

const getMyCommunity = asyncHandler(async (req, res) => {
    const communities = await Community.find({ members: req.user._id }).lean();
    ok(res, communities.map(({ members, ...c }) => ({ ...c, membersCount: members.length })), "Communities fetched");
});

const getCommunity = asyncHandler(async (req, res) => {
    assertId(req.params.communityId, "community ID");
    const community = await Community.findById(req.params.communityId)
        .populate("ownerId", PUBLIC_USER)
        .lean();
    if (!community) throw new ApiError(404, "Community not found");
    const userId = req.user?._id;
    const isMember = !!userId && community.members.some((id) => id.equals(userId));
    const membersCount = community.members.length;
    community.members = community.members.slice(0, 50);
    await Community.populate(community, { path: "members", select: PUBLIC_USER });
    ok(res, { ...community, isMember, membersCount }, "Community fetched");
});

const getCommunityPosts = asyncHandler(async (req, res) => {
    const { communityId } = req.params;
    assertId(communityId, "community ID");
    const community = await Community.findById(communityId).select("members");
    if (!community) throw new ApiError(404, "Community not found");
    const userId = req.user?._id;
    const query = { communityId };
    if (!userId) query.isPublic = true;
    else if (!community.members.some((id) => id.equals(userId))) {
        query.$or = [{ isPublic: true }, { owner: userId }];
    }
    const paging = paginate(req.query);
    const [total, posts] = await Promise.all([
        Post.countDocuments(query),
        Post.find(query).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
            .populate("owner", "username avatar").lean(),
    ]);
    ok(res, { posts, pagination: pageInfo(total, paging) }, "Community posts fetched");
});

// isCommunityOwner has already loaded req.community
const updateCommunity = asyncHandler(async (req, res) => {
    const community = req.community;
    if (req.body?.communityName) {
        community.communityName = await checkName(req.body.communityName, community._id);
    }
    const oldAvatar = community.avatar;
    const avatar = await uploadOnCloudinary(req.files?.avatarFile?.[0]?.path);
    if (avatar) community.avatar = avatar;
    await community.save();
    if (avatar) await removeFromCloudinary(oldAvatar);
    ok(res, community, "Community updated");
});

const deleteCommunity = asyncHandler(async (req, res) => {
    const { _id, avatar } = req.community;
    const posts = await Post.find({ communityId: _id }).select("image");
    await mongoose.connection.transaction(async (session) => {
        await deletePostsCascade(posts.map((p) => p._id), session);
        await Community.deleteOne({ _id }, { session });
    });
    await Promise.all([avatar, ...posts.map((p) => p.image)].map(removeFromCloudinary));
    ok(res, null, "Community deleted");
});

export { createCommunity, getMyCommunity, getCommunity, getCommunityPosts, updateCommunity, deleteCommunity };
