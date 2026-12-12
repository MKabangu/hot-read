import { useState } from "react";
import {
  BookOpen,
  ShieldAlert,
  ShieldCheck,
  FolderUp,
  Sparkles,
  CheckCircle2,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

export function UploadGuideDialog({ triggerVariant = "header" }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {triggerVariant === "sidebar" ? (
          <Button
            variant="ghost"
            className="w-full justify-start text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-900/50"
          >
            <BookOpen className="mr-2.5 h-4 w-4" />
            How to Upload Cases
          </Button>
        ) : triggerVariant === "inline" ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 underline underline-offset-2"
          >
            <BookOpen className="h-3 w-3" />
            View full attending de-identification &amp; upload guide
          </button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-900/60 border border-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5 text-blue-400" />
            <span className="hidden sm:inline">Upload Guide</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-xl max-h-[88vh] bg-slate-950 border-slate-800 text-slate-100 p-0 overflow-hidden">
        <div className="p-6 pb-4 border-b border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              Attending Guide: Uploading De-Identified Cases
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Prepare anonymized DICOM cases from PACS for morning Hot Seat rounds in four quick steps.
            </DialogDescription>
          </DialogHeader>
        </div>

        <ScrollArea className="max-h-[68vh] px-6 py-4">
          <div className="space-y-4 pb-2 text-xs leading-relaxed text-slate-300">
            {/* Step 1 */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="h-5 w-5 rounded-full bg-blue-600/25 border border-blue-500/40 text-blue-300 text-[11px] font-bold flex items-center justify-center">
                  1
                </span>
                Export &amp; De-Identify a Single Series from PACS
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-300 pl-1">
                <li>
                  Export the key series (e.g., Axial CT, CTA, or PA/Lat radiographs) as{" "}
                  <strong className="text-white">.dcm</strong> files into a single folder (e.g.,{" "}
                  <code className="px-1 py-0.5 rounded bg-slate-950 text-slate-200">000.dcm</code>,{" "}
                  <code className="px-1 py-0.5 rounded bg-slate-950 text-slate-200">001.dcm</code>).
                </li>
                <li>
                  Use your PACS or DICOM viewer&apos;s anonymize-on-export option (e.g., Horos/OsiriX{" "}
                  <em>Anonymize &amp; Export</em>, RadiAnt <em>Export → DICOM (Anonymize)</em>, or 3D Slicer).
                </li>
                <li>
                  Keep slice count focused (typically 20–120 key slices) so residents load the stack rapidly on mobile phones during rounds.
                </li>
              </ul>
            </div>

            {/* Burned-in PHI Warning */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Check for Burned-In Pixel PHI Before Uploading
              </div>
              <p className="text-xs text-amber-100/90">
                Header scrubbing cannot erase text burned directly into pixel data. Exclude{" "}
                <strong>dose reports, requisition screen-captures, secondary captures, and ultrasound headers</strong>{" "}
                that show a patient name, MRN, accession number, or exact exam date on the image itself.
              </p>
            </div>

            {/* Step 2 */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="h-5 w-5 rounded-full bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center justify-center">
                  2
                </span>
                Automatic In-Browser Header Scrubbing
              </div>
              <p className="text-slate-300">
                Before uploading any file, HotRead runs client-side DICOM anonymization via{" "}
                <code className="px-1 py-0.5 rounded bg-slate-950 text-slate-200">dcmjs</code> and keeps only the tags needed to show the image. If any file cannot be cleaned, nothing is uploaded. Removed tags include:
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300 bg-slate-950/70 border border-slate-800/80 rounded-lg p-2.5">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> Patient Name &amp; ID</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> Birth Date, Age, Sex</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> All Dates &amp; Accession #</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> Institution &amp; Staff Names</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> Descriptions &amp; Private Tags</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" /> History &amp; Comments</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="h-5 w-5 rounded-full bg-blue-600/25 border border-blue-500/40 text-blue-300 text-[11px] font-bold flex items-center justify-center">
                  3
                </span>
                Upload Your Folder
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-300 pl-1">
                <li>
                  Click <strong className="text-white">Login</strong> in the top-right to sign in or create an attending account.
                </li>
                <li>
                  Click <strong className="text-white inline-flex items-center gap-1"><FolderUp className="h-3 w-3" /> Upload DICOM</strong> in the header.
                </li>
                <li>
                  Enter an <strong className="text-white">unknown-friendly Series Name</strong> (e.g.,{" "}
                  <em>&ldquo;Case 1 — Acute RLQ Pain&rdquo;</em> rather than the diagnosis).
                </li>
                <li>
                  Select your <code className="px-1 py-0.5 rounded bg-slate-950">.dcm</code> folder, confirm the PHI checkbox, and click{" "}
                  <strong className="text-white">Upload Files</strong>.
                </li>
              </ol>
            </div>

            {/* Step 4 */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="h-5 w-5 rounded-full bg-purple-600/25 border border-purple-500/40 text-purple-300 text-[11px] font-bold flex items-center justify-center">
                  4
                </span>
                Configure for Morning Hot Seat Rounds
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-300 pl-1">
                <li>
                  Your uploaded case appears under <strong className="text-white">My Cases</strong> and is private to you. Before rounds, use the pencil icon
                  to set it to <em>Public</em> or residents will not see the images. Public means anyone who opens the app
                  can see it, so set it back to private afterward.
                </li>
                <li>
                  Click <strong className="text-white">+ Rounds</strong> to queue it into{" "}
                  <strong className="text-white">Today&apos;s Deck</strong>, or click{" "}
                  <strong className="text-white">Host Hot Seat Room</strong> directly from the preview panel.
                </li>
                <li>
                  Inside the viewer, open <strong className="text-white inline-flex items-center gap-1"><Sparkles className="h-3 w-3 text-sky-400" /> Prep / Qs</strong>{" "}
                  to add the 1-line clinical stem, final diagnosis, teaching pearls, questions, and green{" "}
                  <strong className="text-white">Answer Box</strong> — then press{" "}
                  <strong className="text-white">Space</strong> during rounds to reveal!
                </li>
              </ul>
            </div>

            {/* Alternative: Add Case Link */}
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 flex items-start gap-2.5">
              <Link2 className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-slate-400">
                <strong className="text-slate-200">Already hosted elsewhere?</strong> Once signed in, click{" "}
                <strong className="text-slate-200">+ Add Case</strong> above the Studies table to paste a de-identified{" "}
                <code className="text-slate-300">wadouri:</code> / <code className="text-slate-300">dicomweb:</code> viewer link directly.
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
