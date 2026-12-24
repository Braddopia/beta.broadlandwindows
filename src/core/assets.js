/* core/assets: Embedded logo images (filled in by the build from src/assets). */

/* ---- theme + logos ---- */
export const LOGO_SRC = {
  blue: ASSETS.logoTextBlue,
  white: ASSETS.logoTextWhite,
  full: ASSETS.logoFull,
  textBlue: ASSETS.logoTextBlue,
  textWhite: ASSETS.logoTextWhite,
  emblem: ASSETS.emblem,
  icon: ASSETS.emblemIcon,
};

/** (v19.18.108, the owner's request) the handwriting of a typed signature on printed documents. The font (Dancing
   Script, SIL Open Font License) is inside the app, so the signature looks the same on every device and in every PDF:
   Segoe Script and Brush Script are missing on many phones and tablets. */
export const SIGN_CSS = `@font-face{font-family:"Broadland Signature";src:url(${ASSETS.signatureFont}) format("woff2")}
.sn{font:400 18pt/1.1 "Broadland Signature","Segoe Script","Brush Script MT",cursive}`;

/** (v19.18.113) the wall board's lettering (Figtree, SIL Open Font License), inside the app like the signature's, so the
    board prints the same on every computer, online or not */
export const BOARD_FONT_CSS = `@font-face{font-family:"Broadland Board";font-weight:300 900;src:url(${ASSETS.boardFont}) format("woff2")}`;
