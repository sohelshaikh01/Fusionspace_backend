import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, text, paginate, pageInfo, getViewablePost, deletePostsCascade } from "../utils/helpers.js";
import { uploadOnCloudinary, removeFromCloudinary } from "../utils/cloudinary.js";
import { Community } from "../models/community.models.js";
import { Post } from "../models/post.models.js";
import { Like } from "../models/like.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const findOwnPost = async (postId, userId) => {
    assertId(postId, "post ID");
    const post = await Post.findById(postId);
    if (!post) throw new ApiError(404, "Post not found");
    if (!post.owner.equals(userId)) throw new ApiError(403, "Not allowed to change this post");
    return post;
};

const getPosts = asyncHandler(async (req, res) => {
    const paging = paginate(req.query);
    const query = { owner: req.user._id };
    const [total, posts] = await Promise.all([
        Post.countDocuments(query),
        Post.find(query).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
            .populate("owner", "username avatar")
            .populate("communityId", "communityName avatar")
            .lean(),
    ]);
    ok(res, { posts, pagination: pageInfo(total, paging) }, "Your posts fetched");
});

const publishAPost = asyncHandler(async (req, res) => {
    const content = text(req.body?.text, "Post content", 2000);
    const communityId = req.body.communityId || null;
    if (communityId) {
        assertId(communityId, "community ID");
        const community = await Community.findById(communityId).select("members");
        if (!community) throw new ApiError(404, "Community not found");
        if (!community.members.some((id) => id.equals(req.user._id))) {
            throw new ApiError(403, "You must be a member of this community to post here");
        }
    }
    const image = await uploadOnCloudinary(req.files?.imageFile?.[0]?.path);
    const post = await Post.create({
        text: content,
        image,
        owner: req.user._id,
        isPublic: !communityId, // community posts are for members
        communityId,
    });
    ok(res, post, "Post published", 201);
});

const getPostById = asyncHandler(async (req, res) => {
    const post = await getViewablePost(req.params.postId, req.user);
    await post.populate("owner", "username avatar");
    await post.populate("communityId", "communityName avatar ownerId");
    const { communityId: community, ...rest } = post.toObject();
    const userId = req.user?._id;
    const isOwner = !!userId && post.owner._id.equals(userId);
    const ownsCommunity = !!userId && !!community?.ownerId?.equals(userId);
    ok(res, {
        ...rest,
        communityDetails: community,
        isLiked: !!userId && !!(await Like.exists({ postId: post._id, likeBy: userId })),
        canDelete: isOwner || ownsCommunity,
    }, "Post fetched");
});

const updateAPost = asyncHandler(async (req, res) => {
    const post = await findOwnPost(req.params.postId, req.user._id);
    post.text = text(req.body?.text, "Post content", 2000);
    const oldImage = post.image;
    const image = await uploadOnCloudinary(req.files?.imageFile?.[0]?.path);
    if (image) post.image = image;
    await post.save();
    if (image) await removeFromCloudinary(oldImage);
    ok(res, post, "Post updated");
});

const deleteAPost = asyncHandler(async (req, res) => {
    assertId(req.params.postId, "post ID");
    const post = await Post.findById(req.params.postId);
    if (!post) throw new ApiError(404, "Post not found");
    const allowed = post.owner.equals(req.user._id) ||
        (post.communityId && await Community.exists({ _id: post.communityId, ownerId: req.user._id }));
    if (!allowed) throw new ApiError(403, "Not allowed to delete this post");
    await mongoose.connection.transaction((session) => deletePostsCascade([post._id], session));
    await removeFromCloudinary(post.image);
    ok(res, {}, "Post deleted");
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    const post = await findOwnPost(req.params.postId, req.user._id);
    post.isPublic = !post.isPublic;
    await post.save();
    ok(res, post, "Post visibility changed");
});

export { getPosts, publishAPost, getPostById, updateAPost, deleteAPost, togglePublishStatus };
