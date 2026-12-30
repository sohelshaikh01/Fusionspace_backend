import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { uploadOnCloudinary, removeFromCloudinary } from "../utils/cloudinary.js";
import { assertId, text, paginate, pageInfo, PUBLIC_USER } from "../utils/helpers.js";
import { User, hashToken } from "../models/user.models.js";
import { Post } from "../models/post.models.js";
import { Follow } from "../models/follows.models.js";
const ok = (res, data, message, status = 200) =>
    res.status(status).json(new ApiResponse(status, data, message));

const cookieOptions = () => {
    const prod = process.env.NODE_ENV === "production";
    return { httpOnly: true, secure: prod, sameSite: prod ? "none" : "lax" };
};

// Creates a token, stores only its hash, and sends it as a cookie
const startSession = async (res, user, status, message) => {
    const token = user.generateRefreshToken();
    await User.updateOne({ _id: user._id }, { refreshToken: hashToken(token) });
    const { password, refreshToken, ...safeUser } = user.toObject();
    res.cookie("refreshToken", token, { ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });
    ok(res, { user: safeUser }, message, status);
};

const checkEmail = (value) => {
    const email = text(value, "Email", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email");
    return email;
};

const checkUsername = (value) => {
    const username = text(value, "Username", 30, 3).toLowerCase();
    if (!/^[a-z0-9_]+$/.test(username)) throw new ApiError(400, "Username can use only letters, numbers and _");
    return username;
};

const registerUser = asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const fullName = text(body.fullName, "Full name", 60);
    const email = checkEmail(body.email);
    const username = checkUsername(body.username);
    const bio = text(body.bio ?? "", "Bio", 200, 0);
    const { password } = body;
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
        throw new ApiError(400, "Password must be 8-72 characters");
    }
    if (await User.exists({ $or: [{ username }, { email }] })) {
        throw new ApiError(409, "User with email or username already exists");
    }
    const path = req.files?.avatar?.[0]?.path;
    if (!path) throw new ApiError(400, "Avatar file is required");
    const avatar = await uploadOnCloudinary(path);
    const user = await User.create({ fullName, email, username, password, bio, avatar });
    await startSession(res, user, 201, "Account created");
});

const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
        throw new ApiError(400, "Email and password are required");
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    // Same message for both cases, so emails can't be guessed
    if (!user || !(await user.isPasswordCorrect(password))) {
        throw new ApiError(401, "Invalid email or password");
    }
    await startSession(res, user, 200, "Logged in");
});

const logoutUser = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    // Remove the refreshToken from the database
    await User.findByIdAndUpdate(
        userId,
        {
            $unset: {
                refreshToken: 1
            }
        },
        {
            new: true
        }
    );


    return res.status(200)
        .clearCookie("refreshToken", cookieOptions())
        .json(
            new ApiResponse(200, {}, "User logged out successfully")
        );
});

const getCurrentUserProfile = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const userProfile = await User.findById(userId).select(
        "-password -refreshToken"
    );

    if (!userProfile) {
        throw new ApiError(404, "User not found");
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, userProfile, "Current user details fetched successfully")
        );
});

const getUserProfile = asyncHandler(async (req, res) => {
    const { userId } = req.params;
    assertId(userId, "user ID");
    const user = await User.findById(userId).select(`${PUBLIC_USER} bio createdAt`);
    if (!user) throw new ApiError(404, "User not found");
    const [isFollowing, followersCount, followingCount] = await Promise.all([
        req.user ? Follow.exists({ followerId: req.user._id, followingId: userId }) : null,
        Follow.countDocuments({ followingId: userId }),
        Follow.countDocuments({ followerId: userId }),
    ]);
    ok(res, { user, isFollowing: !!isFollowing, followersCount, followingCount }, "Profile fetched");
});

const updateMyProfile = asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const user = await User.findById(req.user._id);
    if (body.fullName !== undefined) user.fullName = text(body.fullName, "Full name", 60);
    if (body.bio !== undefined) user.bio = text(body.bio, "Bio", 200, 0);
    // Only validate what changed, so older accounts can still edit other fields
    if (body.username && body.username !== user.username) user.username = checkUsername(body.username);
    if (body.email && body.email.toLowerCase() !== user.email) {
        const valid = typeof body.currentPassword === "string" && await user.isPasswordCorrect(body.currentPassword);
        if (!valid) throw new ApiError(403, "Enter your current password to change email");
        user.email = checkEmail(body.email);
    }
    if (await User.exists({ _id: { $ne: user._id }, $or: [{ username: user.username }, { email: user.email }] })) {
        throw new ApiError(409, "Email or username is already in use");
    }
    const oldAvatar = user.avatar;
    const avatar = await uploadOnCloudinary(req.files?.avatar?.[0]?.path);
    if (avatar) user.avatar = avatar;
    await user.save();
    if (avatar) await removeFromCloudinary(oldAvatar);
    const { password, refreshToken, ...safeUser } = user.toObject();
    ok(res, safeUser, "Profile updated");
});

const getUserPosts = asyncHandler(async (req, res) => {
    const { userId } = req.params;
    assertId(userId, "user ID");
    const paging = paginate(req.query, 20);
    const query = { owner: userId };
    if (req.user?._id.toString() !== userId) query.isPublic = true;
    const [total, posts] = await Promise.all([
        Post.countDocuments(query),
        Post.find(query).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
            .populate("owner", "username avatar").lean(),
    ]);
    ok(res, { posts, pagination: pageInfo(total, paging) }, "User posts fetched");
});

export {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUserProfile,
    getUserProfile,
    updateMyProfile,
    getUserPosts
};
