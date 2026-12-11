import { useContext } from 'react';
import { Plus, Trash2, CheckSquare, X } from 'lucide-react';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';

export default function HotSeatBottomBar() {
  const {
    roomCode,
    isHost,
    currentCase,
    mySubmission,
    boxDrawMode,
    setBoxDrawMode,
    clearMyBoxes,
  } = useContext(HotSeatContext);

  const isAnswerMode = isHost && boxDrawMode === 'answer';
  const boxCount = isHost
    ? (currentCase?.answerBoxes?.length || 0)
    : (mySubmission?.boxes?.length || 0);

  const isDrawing = Boolean(boxDrawMode);

  const handleToggleDraw = () => {
    if (isDrawing) {
      setBoxDrawMode(null);
    } else {
      setBoxDrawMode(isHost ? 'answer' : 'resident');
    }
  };

  // Show on viewer whenever in a room or host wants to draw an answer box
  if (!roomCode && !isHost) return null;

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 shadow-xl backdrop-blur-md">
      <span className="text-xs font-medium text-slate-300 px-1.5 whitespace-nowrap">
        {boxCount} {boxCount === 1 ? 'box' : 'boxes'}
      </span>

      <div className="h-4 w-px bg-slate-700/80" />

      <button
        type="button"
        onClick={handleToggleDraw}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
          isDrawing
            ? isAnswerMode
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'bg-sky-400 text-slate-950 shadow-sm'
            : 'bg-slate-800/90 text-slate-100 hover:bg-slate-700 border border-slate-700'
        }`}
      >
        {isDrawing ? (
          <>
            <X className="h-3.5 w-3.5" />
            Cancel
          </>
        ) : (
          <>
            {isHost ? <CheckSquare className="h-3.5 w-3.5 text-emerald-400" /> : <Plus className="h-3.5 w-3.5" />}
            {isHost ? 'Answer box' : 'Add box'}
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          if (isHost) {
            // Ensure host clear targets answer boxes
            if (boxDrawMode !== 'answer') {
              setBoxDrawMode('answer');
              setTimeout(() => clearMyBoxes(), 0);
            } else {
              clearMyBoxes();
            }
          } else {
            clearMyBoxes();
          }
        }}
        disabled={boxCount === 0}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-slate-800/80 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Clear
      </button>
    </div>
  );
}
