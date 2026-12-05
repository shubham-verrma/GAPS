/* ==========================================================================
   THE RISE 2026 — page data for /rise.

   Every string below is verbatim from rise/COPY.md. Do not reword anything
   here; change COPY.md first, then copy the new wording across exactly.

   Prose (the Prologue, the four numbers, the four movements, the Close)
   lives in rise/index.html. The repeated items live here and rise.js draws
   them: speakers, awards and the gallery slots.

   Paths are relative to rise/index.html, which sits one folder deep, so
   shared files start with "../".

   THE PHOTOGRAPHS
   The originals are in "The Rise/" and are never edited. The copies the
   page uses were exported from them as WebP with every piece of camera
   data removed (EXIF, GPS) and turned upright:
     speakers   ../media/rise/speakers/[name].webp        4:5, 720 x 900
                (the panel's card is wide, so its photo is 1440 x 900)
     movements  ../media/rise/evening/[title].webp        1200 on the long side
                (wide ones 1200 x 800, upright ones 960 x 1200)
     awards     ../media/rise/awards/[winner].webp        1200 x 800
     gallery    ../media/rise/gallery/[file].webp         1600 x 1067, opened full size
                ../media/rise/gallery/thumb/[file].webp   600 x 400, in the ring
     prologue   ../media/rise/photos/grv08915.webp        3:2, 1200 x 800, in index.html
   Speaker and award files are named after the person exactly as written
   below ("Dr S. S. Acharya" becomes dr-s-s-acharya, "The Founders' Panel"
   becomes the-founders-panel). Movement files are named after the title.

   ADDING OR CHANGING A PHOTO
   1. Export it the same way into the right folder.
   2. List it in PHOTOS below with its width and height in pixels (the page
      reserves the space from those, so nothing shifts as it loads), or add
      a line to GALLERY.
   A speaker, movement or award that is not listed in PHOTOS shows the
   marked placeholder (a movement shows its numeral, large, instead). If a
   listed file is missing or misnamed, the placeholder comes back by itself.
   Never point a slot at a stock or generated image.

   MISSING DETAILS
   Where a detail is missing the page shows nothing in its place (owner's
   decision, 6 December 2026): an award with an empty `company` shows the
   winner's name alone, and the Founders' Panel card, whose `names` list is
   empty, shows its role alone. Nothing on the page is marked as
   unconfirmed.
   ========================================================================== */

/* --------------------------------------------------------------------------
   FILM — the hero film, the whole teaser (2 minutes 17 seconds). rise.js
   picks one entry: the first whose `maxWidth` the viewport fits inside, or
   the "mobile" entry whenever the visitor has Save-Data on. The last entry
   has no maxWidth and is the default.
     src      the film. Nothing of it is fetched until the visitor scrolls,
              turns the wheel or touches the page (or presses "Watch with
              sound").
     opensAt  seconds. The film opens on a moment of black, so the cover
              image stays in the letters until the film has reached this
              point, where its picture is up.
   Before any scrolling the letters hold the cover image, which is in
   index.html (rise-cover-wide.webp under 768px, rise-cover-desktop.webp
   above) so that it can be fetched first.
   -------------------------------------------------------------------------- */
export const FILM = [
  {
    id: "mobile",
    maxWidth: 767,
    src: "../media/rise/rise-teaser-mobile.mp4",
    opensAt: 0.45,
  },
  {
    id: "desktop",
    src: "../media/rise/rise-teaser-desktop.mp4",
    opensAt: 0.45,
  },
];

/* --------------------------------------------------------------------------
   PHOTOS — the photographs in place, by file name without ".webp", each
   with its width and height in pixels.
   `focus` (movements only) is the part of the photo to keep in view when
   the slot is a different shape from the file: the slot is 3:2 on phones
   and 4:5 when the evening travels sideways on desktop. It is a CSS
   object-position: "50% 50%" is the middle.
   `tall: true` (movements only) keeps the slot 4:5 at every width, for an
   upright photo that must be seen whole.
   -------------------------------------------------------------------------- */
const AWARD_SIZE = { w: 1200, h: 800 };

export const PHOTOS = {
  speakers: {
    "dr-s-s-acharya": { w: 720, h: 900 },      // from "nsic chair 2"
    "ram-agarwal": { w: 720, h: 900 },         // from "ram agarwal vishal 2"
    "aman-gupta": { w: 720, h: 900 },          // from "aman gupta solo"
    "the-founders-panel": { w: 1440, h: 900 }, // from "GRV08481"
    "rajiv-k-chawla": { w: 720, h: 900 },      // from "nhost1", head and shoulders
  },
  awards: {
    "prateek-agarwal": AWARD_SIZE,
    "yuvarat-soni": AWARD_SIZE,
    "neeru-singhal": AWARD_SIZE,
    "toinali-chophi": AWARD_SIZE,
    "mihir-vadgama": AWARD_SIZE,
    "gaurav-pansari": AWARD_SIZE,
    "raghav-mehta": AWARD_SIZE,
    "kapil-kumar": AWARD_SIZE,
    "rahat-bhatia": AWARD_SIZE,
    "tajinder-kharbanda": AWARD_SIZE,
    "manoj-agarwal": AWARD_SIZE,
    "roohi-sharma": AWARD_SIZE,
    "presto-group": AWARD_SIZE,
  },
  movements: {
    "welcome-and-networking": { w: 1200, h: 800, focus: "57% 50%" }, // from "DSCF1685", two guests talking
    "the-founders-panel": { w: 960, h: 1200, focus: "50% 45%" },     // from "GRV08664"
    "a-cultural-experience": { w: 1200, h: 800, focus: "50% 50%" },  // from "cultural perf"
    "the-rise-awards": { w: 960, h: 1200, tall: true },              // from "GRV08271": two whole trophies
  },
};

export const PHOTO_FOLDERS = {
  speakers: "../media/rise/speakers/",
  awards: "../media/rise/awards/",
  movements: "../media/rise/evening/",
  gallery: "../media/rise/gallery/",
  galleryThumbs: "../media/rise/gallery/thumb/",
};

/* --------------------------------------------------------------------------
   GALLERY — the photographs in the ring, in order. The first three were
   set by the owner; the rest are every other event photo that is not on a
   speaker card, a movement or the Prologue, strongest first. No photo on
   the page appears twice.
   Each is 1600 x 1067 full size and 600 x 400 in the ring. The ring shows
   the small file; the full-size file is fetched only when a photo is
   opened.
   `alt` is read out by screen readers and never shown. It says what is in
   the photo. Nobody is named unless the photo's own file name names them.
   Left out on purpose: "GRV09130", whose stage screen names an award and a
   winner outside the 17 in COPY.md.
   -------------------------------------------------------------------------- */
export const GALLERY_SIZE = { w: 1600, h: 1067, thumbW: 600, thumbH: 400 };

export const GALLERY = [
  { file: "rajiv-chawla", alt: "Rajiv K Chawla speaking to the room in front of the stage, microphone in hand" },
  { file: "rajiv-chawla-and-aman-gupta", alt: "Rajiv K Chawla and Aman Gupta in front of the stage as guests applaud" },
  { file: "shubham-with-baggry", alt: "Two guests beside a gold wall, one pointing across the room" },
  { file: "aman-gupta-on-stage", alt: "Aman Gupta in conversation on stage beneath the big screen" },
  { file: "grv08535", alt: "Guests seated in the ballroom, watching a panel on stage beneath the chandeliers" },
  { file: "grv08785", alt: "A speaker with a microphone addressing guests seated at round tables" },
  { file: "grv09237", alt: "A singer and four musicians performing on stage" },
  { file: "grv08454", alt: "Six guests posing together at the photo wall" },
  { file: "ram-agarwal-vishal", alt: "Ram Agarwal seated on stage beneath the big screen" },
  { file: "grv08307", alt: "Two guests in front of the winged RISE photo wall" },
  { file: "grv08400", alt: "Six men standing together at the photo wall" },
  { file: "nsic-chair", alt: "A bouquet being presented in front of the stage" },
  { file: "cultural-perf-2", alt: "Dancers in white and blue on stage, seen from the audience" },
];

/* --------------------------------------------------------------------------
   SPEAKERS — "On stage", in the order the owner set on 6 December 2026:
   the Host first, then the Chief Guest and the Keynote; Aman Gupta and the
   wide panel card make the second row. This is the order on the page, on
   phones and for screen readers; nothing is reordered in CSS.
   COPY.md lists no names for the Founders' Panel, so its `names` list is
   empty and the card shows the role alone. Add names here only once they
   are in COPY.md.
   `wide: true` is the wide card for a group.
   -------------------------------------------------------------------------- */
export const SPEAKERS = [
  { role: "Host", name: "Rajiv K Chawla", title: "Founder, IamSMEofIndia and GAPS" },
  { role: "Chief Guest", name: "Dr S. S. Acharya", title: "CMD, NSIC" },
  { role: "Keynote", name: "Ram Agarwal", title: "V2 Retail" },
  { role: "In conversation", name: "Aman Gupta", title: "Co-founder, boAt" },
  { role: "The Founders' Panel", names: [], wide: true },
];

/* --------------------------------------------------------------------------
   AWARDS — the 17 Rise Awards, in COPY.md order. The first is the larger
   card. `company` is the company COPY.md gives, shown under the winner's
   name on the back of the card. An empty `company` means COPY.md gives
   none (Gaurav Pansari, Tajinder Kharbanda); the card then shows the
   winner's name alone, with no line in its place. Never add a winner who
   is not in this list.
     show: false     the card is not drawn at all. Four winners are off:
                     Tarun Yadav and Mohd Rizwan, who did not attend, and
                     Joginder Singh Saini and Arpit Gupta, whose photographs
                     have not arrived. Thirteen cards are drawn. To switch a
                     card on, delete `show: false` and add the photo (see
                     the top of this file).
     initials: true  not used at present. A card with this and no photo
                     shows the winner's initials in a ring where the photo
                     would be.
   -------------------------------------------------------------------------- */
export const AWARDS = [
  { category: "THE RISE Entrepreneur of the Year", winner: "Prateek Agarwal", company: "Kavach Infra Projects Pvt Ltd", featured: true },
  { category: "Young Entrepreneur of the Year", winner: "Yuvarat Soni", company: "Pet Theory" },
  { category: "Women Entrepreneur of the Year", winner: "Neeru Singhal", company: "Prekies" },
  { category: "Innovation & Enterprise Excellence Award", winner: "Toinali Chophi", company: "Beauty Barn India" },
  { category: "Emerging Entrepreneur of the Year", winner: "Mihir Vadgama", company: "Mihir Wood Sale" },
  { category: "Business Growth Excellence Award", winner: "Gaurav Pansari", company: "" },
  { category: "Strategic Excellence Award", winner: "Raghav Mehta", company: "Supreme Hydraulics Pvt Ltd" },
  { category: "Next Generation Entrepreneur Award", winner: "Kapil Kumar", company: "Super Sweets" },
  { category: "Global Enterprise Excellence Award", winner: "Rahat Bhatia", company: "Raga Group" },
  { category: "Global Learning & Business Excellence Award", winner: "Tarun Yadav", company: "MD Plastic", show: false },
  { category: "Entrepreneurial Excellence Award", winner: "Joginder Singh Saini", company: "", show: false },
  { category: "Entrepreneurial Resilience Award", winner: "Arpit Gupta", company: "", show: false },
  { category: "Business Transformation Excellence Award", winner: "Tajinder Kharbanda", company: "" },
  { category: "Enterprise Leadership Award", winner: "Manoj Agarwal", company: "Spiro Gears" },
  { category: "Operational Excellence Award", winner: "Mohd Rizwan", company: "Indiafeast Millers", show: false },
  { category: "Social Impact Excellence Award", winner: "Roohi Sharma", company: "Roohi Sharma Collective & Companies" },
  { category: "Growth & Expansion Excellence Award", winner: "Presto Group", company: "Presto Group" },
];

/* --------------------------------------------------------------------------
   Words that are not section copy. All are in the UI section of COPY.md,
   approved by the owner on 6 December 2026, except the first:
   - PLACEHOLDER_LABELS mark a photo slot whose file is missing; with every
     photograph in place none is on show.
   - CONTROL_NAMES are read out by screen readers for icon-only buttons and
     are never shown. `reveal` is the one exception: it is the owner's word
     for the turn button on an award card and shows beside it on hover.
   - The `alt` lines in GALLERY above, read out by screen readers only.
   -------------------------------------------------------------------------- */
export const PLACEHOLDER_LABELS = {
  speakers: "Speaker photo",
  awards: "Award photo",
  movements: "Movement photo",
  gallery: "Gallery photo",
};

export const CONTROL_NAMES = {
  previous: "Previous",
  next: "Next",
  close: "Close",
  reveal: "Reveal",
};
