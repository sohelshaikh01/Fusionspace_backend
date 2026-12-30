import fs from "fs";
import { ApiError } from "../utils/ApiError.js";

export const errorHandler = (err, req, res, next) => {
    // Remove temp uploads left behind by a failed request
    Object.values(req.files || {}).flat().forEach((file) => fs.rm(file.path, { force: true }, () => {}));

    let status = err.statusCode || err.status || 500;
    let message = err.message;
    if (err.code === 11000) [status, message] = [409, "Already exists"];
    else if (err.name === "MulterError") status = 400;
    else if (err.name === "ValidationError" || err.name === "CastError") [status, message] = [400, "Invalid input"];

    if (status >= 500 && !(err instanceof ApiError)) {
        console.error(err);
        message = "Something went wrong";
    }
    res.status(status).json({ statusCode: status, success: false, message });
};
