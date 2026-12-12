// Removes identifying header information from DICOM files before upload.
//
// How it works: we do NOT list what to remove. We list what to KEEP, and
// everything else is dropped. That way a tag we never thought of (a private
// vendor tag, a technologist's name, a series date) is removed by default.
//
// This cannot remove text burned into the picture itself.

import * as dcmjs from "dcmjs";

// The only header tags that survive. The viewer needs these to draw the image.
const TAGS_TO_KEEP = new Set([
  // Basic file facts
  "00080005", // Character set
  "00080008", // Image type
  "00080016", // SOP class (what kind of image this is)
  "00080060", // Modality (CT, MR, CR...)

  // Slice geometry and spacing
  "00180050", // Slice thickness
  "00180088", // Spacing between slices
  "00181114", // Magnification factor
  "00181164", // Imager pixel spacing
  "00200013", // Image number
  "00200032", // Image position
  "00200037", // Image orientation
  "00201041", // Slice location

  // How to decode and display the pixels
  "00280002", // Samples per pixel
  "00280004", // Photometric interpretation
  "00280006", // Planar configuration
  "00280008", // Number of frames
  "00280009", // Frame increment pointer
  "00280010", // Rows
  "00280011", // Columns
  "00280030", // Pixel spacing
  "00280034", // Pixel aspect ratio
  "00280100", // Bits allocated
  "00280101", // Bits stored
  "00280102", // High bit
  "00280103", // Pixel representation
  "00280106", // Smallest pixel value
  "00280107", // Largest pixel value
  "00280120", // Pixel padding value
  "00280121", // Pixel padding range limit
  "00281050", // Window center
  "00281051", // Window width
  "00281052", // Rescale intercept
  "00281053", // Rescale slope
  "00281054", // Rescale type
  "00281056", // VOI LUT function
  "00281101", // Red palette descriptor
  "00281102", // Green palette descriptor
  "00281103", // Blue palette descriptor
  "00281201", // Red palette data
  "00281202", // Green palette data
  "00281203", // Blue palette data
  "00282110", // Lossy compression used
  "00283000", // Modality LUT sequence
  "00283002", // LUT descriptor
  "00283004", // Modality LUT type
  "00283006", // LUT data
  "00283010", // VOI LUT sequence

  // Containers used by multi-frame images. Their contents are filtered too.
  "00209113", // Plane position
  "00209116", // Plane orientation
  "00289110", // Pixel measures
  "00289132", // Frame VOI LUT
  "00289145", // Pixel value transformation
  "52009229", // Shared functional groups
  "52009230", // Per-frame functional groups

  "7FE00010", // The pixels
]);

// ID numbers the file format needs. The originals can be traced back to the
// hospital's PACS, so each one is swapped for a new random number.
const UIDS_TO_REPLACE = [
  "00080018", // This image
  "0020000D", // The study
  "0020000E", // The series
  "00200052", // Frame of reference (lets series line up with each other)
];

const DEFLATED_SYNTAX = "1.2.840.10008.1.2.1.99";
const EXPLICIT_SYNTAX = "1.2.840.10008.1.2.1";

// Copy only the tags on the keep list. Sequences hold nested tags, so filter
// those the same way.
function keepSafeTags(dataset) {
  const safe = {};
  for (const tag of Object.keys(dataset)) {
    if (!TAGS_TO_KEEP.has(tag)) continue;
    const element = dataset[tag];
    if (element.vr === "SQ") {
      safe[tag] = { vr: "SQ", Value: (element.Value || []).map(keepSafeTags) };
    } else {
      safe[tag] = element;
    }
  }
  return safe;
}

// Give the same new ID to the same old ID, so slices stay grouped together.
function replacementUid(oldUid, uidMap) {
  if (!uidMap.has(oldUid)) {
    uidMap.set(oldUid, dcmjs.data.DicomMetaDictionary.uid());
  }
  return uidMap.get(oldUid);
}

/**
 * Takes the raw bytes of one DICOM file and returns the bytes of a cleaned copy.
 * Throws an error if the file cannot be cleaned. Never returns the original.
 * Use one uidMap for all files in an upload.
 */
export function anonymizeDicomBuffer(arrayBuffer, uidMap = new Map()) {
  const original = dcmjs.data.DicomMessage.readFile(arrayBuffer);

  // Dose reports and other documents have no picture, only text.
  if (!original.dict["7FE00010"]) {
    throw new Error("This file has no image in it.");
  }

  const safeTags = keepSafeTags(original.dict);

  for (const tag of UIDS_TO_REPLACE) {
    const oldUid = original.dict[tag]?.Value?.[0];
    if (oldUid) {
      safeTags[tag] = { vr: "UI", Value: [replacementUid(oldUid, uidMap)] };
    }
  }

  // Standard flag that says identifying information was removed.
  safeTags["00120062"] = { vr: "CS", Value: ["YES"] };

  // The file's opening section can also hold IDs and workstation names, so
  // build a new one. The library unzips "deflated" files, so relabel those.
  const syntax = original.meta["00020010"].Value[0];
  const meta = {
    "00020001": { vr: "OB", Value: [new Uint8Array([0, 1]).buffer] },
    "00020010": { vr: "UI", Value: [syntax === DEFLATED_SYNTAX ? EXPLICIT_SYNTAX : syntax] },
  };
  if (safeTags["00080016"]) meta["00020002"] = { vr: "UI", Value: [...safeTags["00080016"].Value] };
  if (safeTags["00080018"]) meta["00020003"] = { vr: "UI", Value: [...safeTags["00080018"].Value] };

  const cleaned = new dcmjs.data.DicomDict(meta);
  cleaned.dict = safeTags;
  return cleaned.write();
}

/**
 * Cleans every file before anything is uploaded.
 * Returns the cleaned files, plus the names of any that failed.
 */
export async function anonymizeFiles(files) {
  const uidMap = new Map();
  const cleanedFiles = [];
  const failedNames = [];

  for (const file of files) {
    try {
      const cleanedBytes = anonymizeDicomBuffer(await file.arrayBuffer(), uidMap);
      cleanedFiles.push(new File([cleanedBytes], file.name, { type: file.type }));
    } catch {
      failedNames.push(file.name);
    }
  }

  return { cleanedFiles, failedNames };
}
