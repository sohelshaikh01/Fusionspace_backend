import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import { ApiError } from "./ApiError.js";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_KEY,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Checks the file's first bytes, not its name or MIME type
const isAllowedImage = (path) => {
    const bytes = Buffer.alloc(12);
    const fd = fs.openSync(path, "r");
    fs.readSync(fd, bytes, 0, 12, 0);
    fs.closeSync(fd);
    const hex = bytes.toString("hex");
    return hex.startsWith("ffd8ff") ||                     // JPG
        hex.startsWith("89504e470d0a1a0a") ||              // PNG
        (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP");
};

const uploadOnCloudinary = async (localFilePath) => {
    if (!localFilePath) return null;
    try {
        if (!isAllowedImage(localFilePath)) {
            throw new ApiError(400, "Only JPG, PNG and WebP images are allowed");
        }
        const response = await cloudinary.uploader.upload(localFilePath, { resource_type: "image" });
        return response.secure_url;
    } catch (error) {
        if (error instanceof ApiError) throw error;
        console.error("Cloudinary upload failed:", error.message);
        throw new ApiError(502, "Image upload failed. Please try again.");
    } finally {
        fs.rmSync(localFilePath, { force: true });
    }
};

// Takes a URL stored in our database (never one sent by the client)
const removeFromCloudinary = async (url) => {
    const publicId = url?.match(/\/upload\/(?:v\d+\/)?(.+)\.\w+$/)?.[1];
    if (!publicId) return;
    try {
        await cloudinary.uploader.destroy(publicId);
    } catch (error) {
        console.error("Cloudinary delete failed:", error.message);
    }
};

export { uploadOnCloudinary, removeFromCloudinary };
