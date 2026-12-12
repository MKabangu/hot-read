import { createClient } from '@supabase/supabase-js';
import { getImageRequestHeaders } from '../lib/caseStorage.js';

// These come from the .env file (see .env.example).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !publishableKey) {
  throw new Error('Supabase settings are missing. Copy .env.example to .env and fill it in.');
}

export const cl = createClient(supabaseUrl, publishableKey);

// Remember the current sign-in token. Supabase renews it about once an hour,
// and the image loader needs it immediately each time it requests a file.
let accessToken = null;
cl.auth.onAuthStateChange((_event, session) => {
  accessToken = session?.access_token ?? null;
});

// The DICOM image loader calls this before every download. It proves who is
// asking, so private cases open only for people allowed to see them.
export function addImageSignIn(_xhr, imageId) {
  return getImageRequestHeaders(imageId, { supabaseUrl, publishableKey, accessToken });
}
