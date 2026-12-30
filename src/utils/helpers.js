import mongoose from "mongoose";
import { ApiError } from "./ApiError.js";
import { Post } from "../models/post.models.js";
import { Comment } from "../models/comment.models.js";
import { Like } from "../models/like.models.js";
import { Community } from "../models/community.models.js";

export const PUBLIC_USER = "username fullName avatar";

export const assertId = (id, name = "ID") => {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, `Invalid ${name}`);
};

// Returns the trimmed string, or throws 400
export const text = (value, name, max, min = 1) => {
    const clean = typeof value === "string" ? value.trim() : "";
    if (clean.length < min || clean.length > max) {
        throw new ApiError(400, `${name} must be ${min}-${max} characters`);
    }
    return clean;
};

export const paginate = (query, defaultLimit = 10) => {
    const page = Math.max(parseInt(query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), 50);
    return { page, limit, skip: (page - 1) * limit };
};

export const pageInfo = (total, { page, limit }) => ({
    totalPosts: total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    hasNextPage: page * limit < total,
    hasPrevPage: page > 1,
    limit,
});

// Visibility rule: public, own post, or member of the post's community
export const getViewablePost = async (postId, user) => {
    assertId(postId, "post ID");
    const post = await Post.findById(postId);
    const allowed = post && (
        post.isPublic ||
        (user && post.owner.equals(user._id)) ||
        (user && post.communityId && await Community.exists({ _id: post.communityId, members: user._id }))
    );
    if (!allowed) throw new ApiError(404, "Post not found");
    return post;
};

// Deletes posts with their comments and likes
export const deletePostsCascade = async (postIds, session) => {
    const commentIds = await Comment.find({ postId: { $in: postIds } }).distinct("_id").session(session);
    await Like.deleteMany({ $or: [{ postId: { $in: postIds } }, { commentId: { $in: commentIds } }] }, { session });
    await Comment.deleteMany({ postId: { $in: postIds } }, { session });
    await Post.deleteMany({ _id: { $in: postIds } }, { session });
};
