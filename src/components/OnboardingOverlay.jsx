import { useState, useEffect, useContext } from "react";
import {
  X,
  ChevronRight,
  ChevronLeft,
  Hand,
  Pencil,
  Radio,
  Eye,
  QrCode,
  ArrowDownLeft,
  ArrowUpLeft,
  ArrowDownRight,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HotSeatContext } from "../context/HotSeatContext.jsx";

const STORAGE_KEY = "hotread_onboarding_seen_v1";

const HOME_STEPS = [
  {
    icon: <Layers className="h-6 w-6" />,
    title: "Queue Today's Rounds",
    description:
      "Browse public cases or click '+ Add to Rounds' to build your morning conference deck, or launch the 1-click Demo.",
    arrow: null,
  },
  {
    icon: <QrCode className="h-6 w-6" />,
    title: "Upload De-Identified Cases & Host",
    description:
      "Click 'Upload Guide' in the header to export & scrub DICOM folders from PACS, or start a zero-login Hot Seat room with a 5-letter code.",
    arrow: null,
  },
];

const DESKTOP_HOST_STEPS = [
  {
    icon: <Hand className="h-6 w-6" />,
    title: "Navigate on your phone",
    description: (
      <ul className="text-left space-y-1.5 text-sm text-white/80">
        <li>• <strong className="text-white">1 finger</strong> — scroll through slices</li>
        <li>• <strong className="text-white">2 fingers</strong> — zoom and pan</li>
        <li>• <strong className="text-white">3 fingers</strong> — window/level</li>
      </ul>
    ),
    arrow: null,
  },
  {
    icon: <Radio className="h-6 w-6" />,
    title: "Share your viewport live",
    description:
      "Residents tap the bottom-left button to take the Hot Seat — it turns red while broadcasting. This screen mirrors their scroll, window, and disappearing ink pen annotations.",
    arrow: "bottom-left",
  },
  {
    icon: <Pencil className="h-6 w-6" />,
    title: "Ask and answer questions",
    description:
      "Tap Prep / Qs in the top-right to set the clinical stem, draw an Answer Box, or add questions. Residents draw boxes and submit reads from their phones.",
    arrow: "top-right",
  },
  {
    icon: <Eye className="h-6 w-6" />,
    title: "Show the answer",
    description:
      "On this presenter screen, press Space to reveal the answer box, poll breakdown, and teaching pearls. Press Space again to hide them.",
    arrow: null,
  },
];

const MOBILE_RESIDENT_STEPS = [
  {
    icon: <Hand className="h-6 w-6" />,
    title: "Navigate on your phone",
    description: (
      <ul className="text-left space-y-1.5 text-sm text-white/80">
        <li>• <strong className="text-white">1 finger</strong> — scroll through slices</li>
        <li>• <strong className="text-white">2 fingers</strong> — zoom and pan</li>
        <li>• <strong className="text-white">3 fingers</strong> — window/level</li>
      </ul>
    ),
    arrow: null,
  },
  {
    icon: <Pencil className="h-6 w-6" />,
    title: "Ask and answer questions",
    description:
      "Tap Answer in the top-right or '+ Add box' at the bottom to draw a box on the finding, then submit your read.",
    arrow: "top-right",
  },
  {
    icon: <Radio className="h-6 w-6" />,
    title: "Share your viewport live",
    description:
      "Tap the white button in the bottom-left to broadcast — it turns red while sharing. Hold it for notes. Long-hold and drag on the image (or pick Ink Pen) to draw disappearing ink.",
    arrow: "bottom-left",
  },
];

function StepDots({ count, current }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={`h-1.5 rounded-full transition-all duration-300 ${
            i === current ? "w-6 bg-white" : "w-1.5 bg-white/30"
          }`}
        />
      ))}
    </div>
  );
}

function ArrowIndicator({ direction }) {
  if (!direction) return null;

  const positionStyle = {
    "top-left": { top: "70px", left: "70px" },
    "top-right": { top: "58px", right: "48px" },
    "bottom-left": { bottom: "60px", left: "48px" },
    "bottom-right": { bottom: "60px", right: "48px" },
  };

  const arrowIcon = {
    "top-left": <ArrowUpLeft className="h-7 w-7" />,
    "top-right": <ArrowUpRight className="h-7 w-7" />,
    "bottom-left": <ArrowDownLeft className="h-7 w-7" />,
    "bottom-right": <ArrowDownRight className="h-7 w-7" />,
  };

  return (
    <div
      className="fixed z-[10000] text-white animate-bounce pointer-events-none drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]"
      style={positionStyle[direction]}
    >
      {arrowIcon[direction]}
    </div>
  );
}

export default function OnboardingOverlay({ page = "home" }) {
  const hotSeat = useContext(HotSeatContext);
  const demoGuideOpen = hotSeat?.demoGuideOpen || false;
  const setDemoGuideOpen = hotSeat?.setDemoGuideOpen;

  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  const userAgent = typeof window.navigator === "undefined" ? "" : navigator.userAgent;
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

  const steps =
    page === "home"
      ? HOME_STEPS
      : isMobile
        ? MOBILE_RESIDENT_STEPS
        : DESKTOP_HOST_STEPS;

  useEffect(() => {
    try {
      const seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      const key = page === "home" ? "home" : isMobile ? "viewer_mobile" : "viewer_desktop";
      if (!seen[key]) {
        // Don't pop up right on top of the initial Host QR modal
        if (!(page === "viewer" && hotSeat?.qrModalOpen)) {
          setVisible(true);
        }
      }
    } catch {
      // ignore
    }
  }, [page, isMobile, hotSeat?.qrModalOpen]);

  useEffect(() => {
    if (demoGuideOpen) {
      setStep(0);
      setVisible(true);
    }
  }, [demoGuideOpen]);

  const dismiss = () => {
    setVisible(false);
    setDemoGuideOpen?.(false);
    try {
      const seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      const key = page === "home" ? "home" : isMobile ? "viewer_mobile" : "viewer_desktop";
      seen[key] = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
    } catch {
      // ignore
    }
  };

  const next = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      dismiss();
    }
  };

  const prev = () => {
    if (step > 0) setStep(step - 1);
  };

  if (!visible) return null;

  const currentStep = steps[step];

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={dismiss} />

      <ArrowIndicator direction={currentStep.arrow} />

      <div className="relative z-10 w-[390px] max-w-[92vw] bg-slate-950/92 border border-white/10 rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-6 backdrop-blur-xl">
        <button
          onClick={dismiss}
          className="absolute top-4 right-4 text-white/40 hover:text-white/80 transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-[10px] uppercase tracking-widest font-bold text-blue-400">
          {page === "home" ? "HotRead Rounds" : "Live Demo"}
        </div>

        <div className="flex flex-col items-center text-center gap-4 px-2">
          <div className="h-14 w-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
            {currentStep.icon}
          </div>
          <div>
            <h3 className="text-lg font-bold text-white mb-2">{currentStep.title}</h3>
            {typeof currentStep.description === "string" ? (
              <p className="text-sm text-white/70 leading-relaxed max-w-xs">{currentStep.description}</p>
            ) : (
              currentStep.description
            )}
          </div>
        </div>

        <StepDots count={steps.length} current={step} />

        <div className="flex items-center gap-3 w-full">
          {step > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={prev}
              className="text-white/60 hover:text-white hover:bg-white/10 flex-1"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={dismiss}
              className="text-white/50 hover:text-white/80 hover:bg-white/5 flex-1"
            >
              Skip
            </Button>
          )}

          <Button
            size="sm"
            onClick={next}
            className="bg-white text-slate-950 hover:bg-white/90 font-semibold flex-1 shadow-lg shadow-white/10"
          >
            {step < steps.length - 1 ? (
              <>
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </>
            ) : (
              "Start reading"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
