// Saves case images in the private "cases" storage bucket and builds the
// details needed to open them again.

export const CASE_BUCKET = "cases";

// The address of a private case image. It only works with a valid sign-in.
export function getCaseFileUrl(supabaseUrl, path) {
  return `${supabaseUrl}/storage/v1/object/authenticated/${CASE_BUCKET}/${path}`;
}

// A long random name, so nobody can guess it. setup.sql checks this format.
export function createCaseFolderName() {
  return `upload_${crypto.randomUUID()}`;
}

// Returns sign-in headers for our own case images, and nothing for any other
// website. Sending the token elsewhere would let that site act as the user.
export function getImageRequestHeaders(imageId, { supabaseUrl, publishableKey, accessToken }) {
  const url = imageId.replace(/^(wadouri|dicomweb):/, "");
  if (!accessToken || !url.startsWith(getCaseFileUrl(supabaseUrl, ""))) return {};
  return { apikey: publishableKey, Authorization: `Bearer ${accessToken}` };
}

// Is this person on the approved faculty list? (See supabase/setup.sql.)
export async function isApprovedFaculty(supabaseClient, userId) {
  const { data, error } = await supabaseClient
    .from("faculty")
    .select("user_id")
    .eq("user_id", userId);
  if (error) throw error;
  return data.length > 0;
}

// Uploads one cleaned file. Throws if it fails, so a case is never saved with
// missing slices.
export async function uploadCaseFile(supabaseClient, path, file) {
  // Browsers often do not know what a .dcm file is, so we label it ourselves.
  // The bucket refuses anything not labeled as DICOM.
  const labeledFile = new Blob([file], { type: "application/dicom" });
  const { error } = await supabaseClient.storage.from(CASE_BUCKET).upload(path, labeledFile);
  if (error) throw error;
}

// Removes files from an upload that did not finish.
export async function removeCaseFiles(supabaseClient, paths) {
  if (paths.length === 0) return;
  const { error } = await supabaseClient.storage.from(CASE_BUCKET).remove(paths);
  if (error) console.error("Could not remove files from the unfinished upload:", error);
}
