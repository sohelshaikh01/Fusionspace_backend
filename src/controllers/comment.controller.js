import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, text, paginate, getViewablePost, PUBLIC_USER } from "../utils/helpers.js";
import { Comment } from "../models/comment.models.js";
import { Post } from "../models/post.models.js";
import { Like } from "../models/like.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const findComment = async (commentId) => {
    assertId(commentId, "comment ID");
    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    return comment;
};

const createComment = asyncHandler(async (req, res) => {
    const post = await getViewablePost(req.params.postId, req.user);
    const content = text(req.body?.content, "Comment", 500);
    let comment;
    await mongoose.connection.transaction(async (session) => {
        [comment] = await Comment.create([{ content, ownerId: req.user._id, postId: post._id }], { session });
        await Post.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } }, { session, timestamps: false });
    });
    await comment.populate("ownerId", PUBLIC_USER);
    ok(res, comment, "Comment added", 201);
});

const getComments = asyncHandler(async (req, res) => {
    const post = await getViewablePost(req.params.postId, req.user);
    const { skip, limit } = paginate(req.query, 50);
    const comments = await Comment.find({ postId: post._id })
        .populate("ownerId", PUBLIC_USER)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);
    ok(res, comments, "Comments fetched");
});

const editComment = asyncHandler(async (req, res) => {
    const comment = await findComment(req.params.commentId);
    if (!comment.ownerId.equals(req.user._id)) throw new ApiError(403, "Not allowed to edit this comment");
    await getViewablePost(comment.postId, req.user);
    comment.content = text(req.body?.content, "Comment", 500);
    await comment.save();
    await comment.populate("ownerId", PUBLIC_USER);
    ok(res, comment, "Comment updated");
});

const deleteComment = asyncHandler(async (req, res) => {
    const comment = await findComment(req.params.commentId);
    const isAuthor = comment.ownerId.equals(req.user._id);
    if (!isAuthor && !(await Post.exists({ _id: comment.postId, owner: req.user._id }))) {
        throw new ApiError(403, "Not allowed to delete this comment");
    }
    await mongoose.connection.transaction(async (session) => {
        const { deletedCount } = await Comment.deleteOne({ _id: comment._id }, { session });
        if (!deletedCount) return;
        await Like.deleteMany({ commentId: comment._id }, { session });
        await Post.updateOne({ _id: comment.postId }, { $inc: { commentCount: -1 } }, { session, timestamps: false });
    });
    ok(res, {}, "Comment deleted");
});

export { createComment, getComments, editComment, deleteComment };
