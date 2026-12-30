import mongoose, { Schema } from "mongoose";

const likeSchema = new Schema(
  {
    likeBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
  },
  { timestamps: true }
);

// One like per user per post / comment
for (const field of ["postId", "commentId"]) {
  likeSchema.index(
    { likeBy: 1, [field]: 1 },
    { unique: true, partialFilterExpression: { [field]: { $type: "objectId" } } }
  );
}

export const Like = mongoose.model("Like", likeSchema);
