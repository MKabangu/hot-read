# HotRead — Radiology Morning Hot Seat Rounds

Interactive collaborative DICOM conference viewer tailored for radiology resident morning "Hot Seat" rounds, forked from AtTheViewBox (`audience`).

> **For teaching only.** Not for clinical decisions. Use de-identified cases only.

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
   - Your uploaded study appears under **My Cases** and is private to you. Before rounds, use the pencil icon to set it to **Public**, or residents will not see the images. Public means anyone who opens the app can see it, so set it back to private afterward.
   - Click **+ Rounds** to queue cases into **Today's Deck**, or **Host Hot Seat Room** on any single case.
   - Inside the viewer, click **Prep / Qs** to add a clinical stem, final diagnosis, teaching pearls, multiple-choice/free-response questions, and an **Answer Box**.
   - Share the 5-letter room code or QR code with residents, call a resident to the Hot Seat, annotate with the **Disappearing Ink Pen**, and press **Space** to reveal answers and teaching pearls.

## Storage Setup (one time)

Cases are kept in your own Supabase project.

1. Open your project on supabase.com and go to **SQL Editor**.
2. Paste in everything from `supabase/setup.sql` and click **Run**.
3. Go to **Authentication**, then **URL Configuration**. Set the Site URL to the address of the app. While testing on your laptop, that is `http://localhost:5173`.
4. Copy `.env.example` to a new file named `.env` and fill in your project's two values.

### Approve a faculty member

New accounts cannot upload. After the person signs up and confirms their email, run this in the **SQL Editor** with their email address:

```sql
insert into public.faculty (user_id)
select id from auth.users
where email = 'name@example.edu' and email_confirmed_at is not null;
```

It should say that one row was added. To remove someone, delete their row from the `faculty` table.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
