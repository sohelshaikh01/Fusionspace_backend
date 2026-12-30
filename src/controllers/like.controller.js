import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { assertId, getViewablePost } from "../utils/helpers.js";
import { Like } from "../models/like.models.js";
import { Post } from "../models/post.models.js";
import { Comment } from "../models/comment.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

// Like row and counter change together
const toggle = async (Model, targetId, filter) => {
    let result;
    await mongoose.connection.transaction(async (session) => {
        const { deletedCount } = await Like.deleteOne(filter, { session });
        if (!deletedCount) await Like.create([filter], { session });
        const doc = await Model.findByIdAndUpdate(
            targetId,
            { $inc: { likeCount: deletedCount ? -1 : 1 } },
            { new: true, session, timestamps: false }
        );
        result = { isLiked: !deletedCount, likeCount: doc.likeCount };
    });
    return result;
};

const togglePostLike = asyncHandler(async (req, res) => {
    const post = await getViewablePost(req.params.postId, req.user);
    ok(res, await toggle(Post, post._id, { likeBy: req.user._id, postId: post._id }), "Like updated");
});

const toggleCommentLike = asyncHandler(async (req, res) => {
    assertId(req.params.commentId, "comment ID");
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    await getViewablePost(comment.postId, req.user);
    ok(res, await toggle(Comment, comment._id, { likeBy: req.user._id, commentId: comment._id }), "Like updated");
});

export { togglePostLike, toggleCommentLike };
