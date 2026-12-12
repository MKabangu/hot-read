// Run with: npm test
// Builds fake DICOM files with made-up patient details, cleans them, and checks
// that none of those details are left anywhere in the file.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import dcmjs from "dcmjs";
import { anonymizeDicomBuffer, anonymizeFiles } from "../src/lib/anonymizeDicom.js";

const SECRET = "ZZSECRET"; // Put in every field that should be removed
const OLD_UID = "1.2.840.99999.777"; // Pretend hospital ID number
const el = (vr, ...Value) => ({ vr, Value });

function fakeDicom({ syntax = "1.2.840.10008.1.2.1", pixels } = {}) {
  const file = new dcmjs.data.DicomDict({
    "00020002": el("UI", "1.2.840.10008.5.1.4.1.1.2"),
    "00020003": el("UI", `${OLD_UID}.1`),
    "00020010": el("UI", syntax),
    "00020016": el("AE", SECRET),
  });
  file.dict = {
    "00080016": el("UI", "1.2.840.10008.5.1.4.1.1.2"),
    "00080018": el("UI", `${OLD_UID}.1`),
    "00080020": el("DA", "19991231"),
    "00080021": el("DA", "19991231"),
    "00080022": el("DA", "19991231"),
    "00080050": el("SH", SECRET),
    "00080060": el("CS", "CT"),
    "00080080": el("LO", SECRET),
    "00080081": el("ST", SECRET),
    "00081010": el("SH", SECRET),
    "00081030": el("LO", SECRET),
    "0008103E": el("LO", SECRET),
    "00081050": el("PN", SECRET),
    "00081140": el("SQ", { "00081155": el("UI", `${OLD_UID}.9`) }),
    "00090010": el("LO", SECRET), // Private vendor tags
    "00091001": el("LO", SECRET),
    "00100010": el("PN", `${SECRET}^PATIENT`),
    "00100020": el("LO", SECRET),
    "00100030": el("DA", "19991231"),
    "00181000": el("LO", SECRET),
    "0020000D": el("UI", `${OLD_UID}.2`),
    "0020000E": el("UI", `${OLD_UID}.3`),
    "00200013": el("IS", "7"),
    "00200032": el("DS", "1", "2", "3"),
    "00204000": el("LT", SECRET),
    "00280002": el("US", 1),
    "00280004": el("CS", "MONOCHROME2"),
    "00280010": el("US", 2),
    "00280011": el("US", 2),
    "00280030": el("DS", "0.5", "0.5"),
    "00280100": el("US", 16),
    "00280101": el("US", 16),
    "00280102": el("US", 15),
    "00280103": el("US", 0),
    "00281050": el("DS", "40"),
    "00281051": el("DS", "80"),
    "00281055": el("LO", SECRET),
    // A sequence we keep, with a secret hidden inside it
    "00283010": el("SQ", { "00283002": el("US", 1, 0, 16), "00283003": el("LO", SECRET), "00283006": el("US", 5) }),
    "00324000": el("LT", SECRET),
    "7FE00010": el("OW", pixels ?? new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer),
  };
  return file.write();
}

const asText = (buffer) => Buffer.from(buffer).toString("latin1");
const read = (buffer) => dcmjs.data.DicomMessage.readFile(buffer);
const bytes = (value) => Buffer.from(value);

test("removes every made-up patient detail", () => {
  const dirty = fakeDicom();
  assert.ok(asText(dirty).includes(SECRET)); // The test file really has secrets
  const text = asText(anonymizeDicomBuffer(dirty));
  assert.ok(!text.includes(SECRET));
  assert.ok(!text.includes("19991231"));
  assert.ok(!text.includes(OLD_UID));
});

test("keeps the pixels and display settings", () => {
  const { dict } = read(anonymizeDicomBuffer(fakeDicom()));
  assert.deepEqual([...bytes(dict["7FE00010"].Value[0])], [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(dict["00280010"].Value[0], 2);
  assert.equal(Number(dict["00281051"].Value[0]), 80);
  assert.equal(dict["00200032"].Value.length, 3);
  assert.equal(dict["00283010"].Value[0]["00283006"].Value[0], 5);
});

test("keeps compressed pixels and their format label", () => {
  const syntax = "1.2.840.10008.1.2.4.70"; // JPEG Lossless
  const pixels = new Uint8Array([255, 216, 9, 8, 7, 6, 255, 217]).buffer;
  const dirty = fakeDicom({ syntax, pixels });
  const cleaned = read(anonymizeDicomBuffer(dirty));
  assert.equal(cleaned.meta["00020010"].Value[0], syntax);
  assert.deepEqual(bytes(cleaned.dict["7FE00010"].Value[0]), bytes(read(dirty).dict["7FE00010"].Value[0]));
});

test("slices from one study stay grouped", () => {
  const uidMap = new Map();
  const a = read(anonymizeDicomBuffer(fakeDicom(), uidMap)).dict;
  const b = read(anonymizeDicomBuffer(fakeDicom(), uidMap)).dict;
  assert.equal(a["0020000D"].Value[0], b["0020000D"].Value[0]);
});

test("reports files it cannot clean and never passes them through", async () => {
  const files = [
    new File([fakeDicom()], "good.dcm"),
    new File([`not a dicom ${SECRET}`], "bad.dcm"),
    new File([fakeDicom().slice(0, 400)], "cut-short.dcm"),
  ];
  const { cleanedFiles, failedNames } = await anonymizeFiles(files);
  assert.deepEqual(cleanedFiles.map((f) => f.name), ["good.dcm"]);
  assert.deepEqual(failedNames, ["bad.dcm", "cut-short.dcm"]);
});

test("demo cases keep identical pixels", () => {
  const root = new URL("../public/demo-cases/", import.meta.url);
  for (const name of fs.readdirSync(root)) {
    const raw = fs.readFileSync(new URL(`${name}/0.dcm`, root));
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
    const before = read(buffer).dict["7FE00010"].Value[0];
    const after = read(anonymizeDicomBuffer(buffer)).dict["7FE00010"].Value[0];
    assert.ok(bytes(before).equals(bytes(after)), name);
  }
});
