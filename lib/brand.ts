/**
 * Tacit Padel brand guidelines
 * Source: brand identity document
 *
 * Brand colours
 * ─────────────
 * Burgundy   #531D26   Tacit Padel
 * Green      #004225   Coaching Academy
 * Navy       #14203E   Player Academy
 * Grey       #4A4A4A   Community Academy
 * Yellow     #F6C749   Brand accent
 * Off-white  #F4F4F4   Used instead of white
 *
 * Black and white are also permitted for logos without a background.
 * When a brand colour is used as a background, use a yellow logo.
 *
 * Fonts
 * ─────
 * Headings: Bank Gothic
 * Body:     Big Caslon
 */

export const brandColors = {
  burgundy: "#531D26",
  green: "#004225",
  navy: "#14203E",
  grey: "#4A4A4A",
  yellow: "#F6C749",
  offWhite: "#F4F4F4",
} as const;

export const brandColorAssociations = {
  burgundy: "Tacit Padel",
  green: "Coaching Academy",
  navy: "Player Academy",
  grey: "Community Academy",
  yellow: "Brand accent",
  offWhite: "Used instead of white",
} as const;

export const brandFonts = {
  heading: "Bank Gothic",
  body: "Big Caslon",
} as const;

/** Logo colour rule: yellow logo on any brand-coloured background */
export const logoOnBrandBackground = brandColors.yellow;
