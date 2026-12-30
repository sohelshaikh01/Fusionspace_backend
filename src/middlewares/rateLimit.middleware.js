import { ApiError } from "../utils/ApiError.js";

// Small in-memory limiter (resets on restart, single server only)
export const rateLimit = (max, windowMs = 15 * 60 * 1000) => {
    const hits = new Map();
    setInterval(() => hits.clear(), windowMs).unref();
    return (req, res, next) => {
        const key = req.user?._id?.toString() || req.ip;
        hits.set(key, (hits.get(key) || 0) + 1);
        if (hits.get(key) > max) return next(new ApiError(429, "Too many requests, try again later"));
        next();
    };
};
