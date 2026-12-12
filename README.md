# HotRead — Radiology Morning Hot Seat Rounds

Interactive collaborative DICOM conference viewer tailored for radiology resident morning "Hot Seat" rounds, forked from AtTheViewBox (`audience`).

## Attending Guide: Uploading De-Identified Cases

1. **Export & Pre-De-Identify from PACS**
   - Export the key series (e.g., Axial CT, CTA, or PA/Lat radiographs) as `.dcm` files into a single folder (`000.dcm`, `001.dcm`, ...).
   - Use your PACS/viewer export anonymizer (e.g., Horos/OsiriX *Anonymize & Export*, RadiAnt *Export → DICOM (Anonymize)*, or 3D Slicer).
   - **Check for burned-in pixel PHI:** Exclude dose reports, requisition screen-captures, secondary captures, or ultrasound headers with patient names, MRNs, or exam dates baked into the pixels.

2. **Automatic Client-Side Header Scrubbing**
   - Before upload, your browser makes a cleaned copy of each file (`src/lib/anonymizeDicom.js`).
   - Only the header tags needed to show the image are kept. Everything else is removed, including names, IDs, dates, institution, staff names, descriptions, and private vendor tags.
   - Study, series, and image ID numbers are replaced with new random ones.
   - If any file cannot be cleaned, nothing is uploaded and the app names the files to take out.
   - This does not remove text burned into the image.

3. **Upload to Your Viewbox**
   - Click **Login** in the top-right to sign in or create an attending account.
   - Click **Upload DICOM** in the header.
   - Give the series an unknown-friendly name (e.g., `Case 1 — Acute RLQ Pain`).
   - Click **Select Folder**, pick your `.dcm` folder, review the file list, check the PHI confirmation box, and click **Upload Files**.
   - *(Optional)* If your de-identified case is already hosted externally, click **+ Add Case** above the Studies table to link its URL directly.

4. **Prepare & Run Morning Hot Seat Rounds**
   - Your uploaded study appears under **My Cases** (use the pencil icon to toggle **Public** if other attendings should also see it).
   - Click **+ Rounds** to queue cases into **Today's Deck**, or **Host Hot Seat Room** on any single case.
   - Inside the viewer, click **Prep / Qs** to add a clinical stem, final diagnosis, teaching pearls, multiple-choice/free-response questions, and an **Answer Box**.
   - Share the 5-letter room code or QR code with residents, call a resident to the Hot Seat, annotate with the **Disappearing Ink Pen**, and press **Space** to reveal answers and teaching pearls.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
