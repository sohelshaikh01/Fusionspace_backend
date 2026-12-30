import jwt from "jsonwebtoken";
import { User, hashToken } from "../models/user.models.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const findUser = async (token) => {
    if (!token) return null;
    try {
        const { _id } = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
        // Matching the stored hash makes logout actually revoke the token
        return await User.findOne({ _id, refreshToken: hashToken(token) })
            .select("-password -refreshToken");
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") return null;
        throw error;
    }
};

export const verifyJWT = asyncHandler(async (req, res, next) => {
    req.user = await findUser(req.cookies.refreshToken);
    if (!req.user) throw new ApiError(401, "Please log in to continue");
    next();
});

// For routes guests can use, but that show more to logged in users
export const optionalJWT = asyncHandler(async (req, res, next) => {
    req.user = await findUser(req.cookies.refreshToken);
    next();
});
