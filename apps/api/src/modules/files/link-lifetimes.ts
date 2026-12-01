/**
 * How long the temporary links to files in the S3 bucket work. Anyone holding such a link can open
 * the file until it expires, so they are as short as the use allows.
 */

/** Pictures and documents are loaded right away. */
export const FILE_LINK_SECONDS = 10 * 60;

/** A video keeps asking for its next part with the same link while it plays. */
export const VIDEO_LINK_SECONDS = 4 * 60 * 60;

/** How long a browser may reuse the redirect; must stay well below the shortest link. */
export const LINK_CACHE_SECONDS = 5 * 60;
