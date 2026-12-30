import multer from "multer";
import { randomUUID } from "crypto";

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, "./public/temp"),
    // Never trust the client's file name
    filename: (req, file, cb) => cb(null, randomUUID())
});

export const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});
