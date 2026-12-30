import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { assertId } from "../utils/helpers.js";
import { Community } from "../models/community.models.js";

const isCommunityOwner = asyncHandler(async (req, res, next) => {
    assertId(req.params.communityId, "community ID");
    const community = await Community.findById(req.params.communityId);
    if (!community) throw new ApiError(404, "Community not found");
    if (!community.ownerId.equals(req.user._id)) {
        throw new ApiError(403, "Only the owner can modify this community");
    }
    req.community = community;
    next();
});

export default isCommunityOwner;
