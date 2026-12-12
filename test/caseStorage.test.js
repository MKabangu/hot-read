// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { createCaseFolderName, getCaseFileUrl, getImageRequestHeaders, uploadCaseFile } from "../src/lib/caseStorage.js";

const settings = {
  supabaseUrl: "https://project.supabase.co",
  publishableKey: "public-key",
  accessToken: "token",
};
const caseUrl = getCaseFileUrl(settings.supabaseUrl, "upload_1/0.dcm");

test("sends the sign-in with our own case images", () => {
  for (const scheme of ["wadouri:", "dicomweb:"]) {
    assert.deepEqual(getImageRequestHeaders(scheme + caseUrl, settings), {
      apikey: "public-key",
      Authorization: "Bearer token",
    });
  }
});

test("never sends the sign-in to another website", () => {
  const others = [
    "https://example.com/0.dcm",
    "http://localhost:5173/demo-cases/cxr_normal/0.dcm",
    "https://project.supabase.co.example.com/storage/v1/object/authenticated/cases/0.dcm",
    `https://example.com/?next=${caseUrl}`,
  ];
  for (const url of others) {
    assert.deepEqual(getImageRequestHeaders("wadouri:" + url, settings), {});
  }
});

test("sends nothing when nobody is signed in", () => {
  assert.deepEqual(getImageRequestHeaders("wadouri:" + caseUrl, { ...settings, accessToken: null }), {});
});

test("folder names match the format that setup.sql requires", () => {
  assert.match(createCaseFolderName(), /^upload_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
});

test("labels uploads as DICOM even when the browser does not", async () => {
  let sent;
  // A stand-in for the network, so this test never contacts the real project.
  const fetch = async (url, options) => {
    sent = { url: String(url), body: options.body };
    return new Response(JSON.stringify({ Id: "1", Key: "cases/upload_1/0.dcm" }), { status: 200 });
  };
  const client = createClient(settings.supabaseUrl, "public-key", {
    auth: { persistSession: false },
    global: { fetch },
  });

  await uploadCaseFile(client, "upload_1/0.dcm", new File(["image"], "0.dcm", { type: "" }));

  assert.equal(sent.url, "https://project.supabase.co/storage/v1/object/cases/upload_1/0.dcm");
  const uploaded = [...sent.body.values()].find((value) => value instanceof Blob);
  assert.equal(uploaded.type, "application/dicom");
  assert.equal(await uploaded.text(), "image");
});
