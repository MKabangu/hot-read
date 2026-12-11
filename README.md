# HotRead — Radiology Morning Hot Seat Rounds

Interactive collaborative DICOM conference viewer tailored for radiology resident morning "Hot Seat" rounds, forked from AtTheViewBox (`audience`).

## Attending Guide: Uploading De-Identified Cases

1. **Export & Pre-De-Identify from PACS**
   - Export the key series (e.g., Axial CT, CTA, or PA/Lat radiographs) as `.dcm` files into a single folder (`000.dcm`, `001.dcm`, ...).
   - Use your PACS/viewer export anonymizer (e.g., Horos/OsiriX *Anonymize & Export*, RadiAnt *Export → DICOM (Anonymize)*, or 3D Slicer).
   - **Check for burned-in pixel PHI:** Exclude dose reports, requisition screen-captures, secondary captures, or ultrasound headers with patient names, MRNs, or exam dates baked into the pixels.

2. **Automatic Client-Side Header Scrubbing**
   - Before uploading any slice from your browser, `UploaderComp` strips DICOM header tags via `dcmjs`:
     - Study Date (`0008,0020`), Study Time (`0008,0030`), Accession Number (`0008,0050`)
     - Institution Name (`0008,0080`), Referring Physician (`0008,0090`), Operators' Name (`0008,1070`)
     - Patient Name (`0010,0010`), Patient ID (`0010,0020`), Birth Date (`0010,0030`), Sex (`0010,0040`), Other Patient IDs (`0010,1000`), Age (`0010,1010`), Size (`0010,1020`), Weight (`0010,1030`), Ethnic Group (`0010,2160`), Additional Patient History (`0010,21B0`), Patient Comments (`0010,4000`).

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
