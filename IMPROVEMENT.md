# Changes made in from version 1

- Include all fixes and improvements through claude.
- Remain changes are notes at the end.

## Before you run it
1. Env variable: make sure it's named CLOUDINARY_CLOUD_KEY. The sample file had a typo (ClOUD).
2. CORS: CORS_ORIGIN must exactly match the frontend URL, with no trailing slash.
3. Database: transactions need MongoDB Atlas or a replica set, not a plain local server.
4. Existing data: delete any duplicate likes or follows, or the new unique indexes won't build.
5. Logins: everyone has to log in again, and logging in on a second device now logs out the first.

## Bugs fixed
1. Community update was wired to the wrong handlers, and the members route had a typo.
2. Likes now show the correct state and count.
3. Editing a post with a new image now works, and images are optional.
4. Old images are now actually deleted from Cloudinary.
5. New comments show their author, and an empty comment list no longer shows another post's comments.
6. Deleting a post or community also removes its comments and likes.
7. The feed sorts correctly and includes your joined communities.
8. Errors now return JSON messages, so the UI can display them.

## Security
1. Private community posts are hidden from non-members, including their comments and likes.
2. Other users can no longer toggle your post's visibility or see your email.
3. Logout now really cancels the token.
4. Added input validation, rate limits, page size limits and a cross-site request check.
5. Uploads are limited to 5 MB JPG, PNG or WebP, and the temp folder is no longer public.
6. Login gives the same error for a wrong email or password, and changing email needs your current password.
7. Search treats input as plain text.

## Database models
1. Added unique indexes for likes and follows, plus indexes for common queries.

## UI
1. Forms no longer reset behind a full-page loader when you submit.
2. Fixed broken profile and community links, and added Trending to the mobile menu.
3. Profile shows correct post and follower counts, and your own private posts.
4. Edit Profile now has username, bio and avatar fields.
5. Pages that need login redirect guests.
6. Post and community pages show an error instead of loading forever.
7. Post owners can delete comments, and community owners can delete posts in their community.
8. Bio is optional at signup, and logout clears the previous user's data.
9. Left out to keep it simple
10. There are no "Load more" buttons yet. The UI shows up to 10 feed posts, 20 profile posts and 50 comments.
11. There's no password change or community edit screen, and trending isn't cached.
12. Some components appear unused (CommentSection, LikeButton, CommunityCard, MemberList, CreateCommunityForm, Modal, Icon). You can delete them after checking.

## Fixes and improvement
1. Normalize users array in community model.
