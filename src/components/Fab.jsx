import { mergeProps, useLongPress, usePress } from "react-aria";
import { Button } from "@/components/ui/button";
import { useContext } from "react";
import { DataContext, DataDispatchContext } from "../context/DataContext.jsx";
import { HotSeatContext } from "../context/HotSeatContext.jsx";
import { LocateFixed } from "lucide-react";
import { UserContext } from "../context/UserContext";

function Fab() {
  const { sharingUser, sharingPending, sessionId } = useContext(DataContext).data;
  const { userData } = useContext(UserContext).data;
  const { dispatch } = useContext(DataDispatchContext);
  const {
    roomCode,
    hotSeatUserId,
    setPrepDialogOpen,
    setPrepDialogTab,
  } = useContext(HotSeatContext);

  const isBroadcasting = Boolean(sharingUser && userData?.id && sharingUser === userData.id);
  const isInHotSeat = Boolean(hotSeatUserId && userData?.id && hotSeatUserId === userData.id);

  let { longPressProps } = useLongPress({
    accessibilityDescription: "Hold to open Hot Seat notes and controls",
    onLongPress: () => {
      setPrepDialogTab("questions");
      setPrepDialogOpen(true);
    },
  });

  let { pressProps } = usePress({
    onPress: () => {
      if (sessionId || roomCode) {
        dispatch({ type: "toggle_sharing", payload: { userData } });
      } else {
        setPrepDialogTab("share");
        setPrepDialogOpen(true);
      }
    },
  });

  if (!userData) return null;

  return (
    <div className="fixed left-3 bottom-3 z-30 flex items-center gap-2">
      <Button
        disabled={sharingPending}
        size="icon"
        {...mergeProps(pressProps, longPressProps)}
        className={`h-10 w-10 rounded-xl shadow-lg transition-all ${
          isBroadcasting
            ? "bg-red-600 hover:bg-red-500 text-white ring-2 ring-red-400/60 animate-pulse"
            : isInHotSeat
              ? "bg-amber-400 hover:bg-amber-300 text-slate-950 ring-2 ring-amber-300/60"
              : "bg-white hover:bg-slate-200 text-slate-950"
        }`}
        title={
          isBroadcasting
            ? "Broadcasting live (tap to stop, hold for controls)"
            : sessionId || roomCode
              ? "Tap to broadcast viewport live (hold for notes)"
              : "Open Share & Hot Seat controls"
        }
      >
        <LocateFixed strokeWidth={1.75} className="h-5 w-5" />
      </Button>
      {isBroadcasting && (
        <span className="hidden sm:inline-flex items-center rounded-full bg-red-600/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
          Live
        </span>
      )}
    </div>
  );
}

export default Fab;
