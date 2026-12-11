import { useContext, useEffect, useState } from 'react';
import * as cornerstone from '@cornerstonejs/core';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Contrast,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  PlayCircle,
  QrCode,
  Radio,
  Shuffle,
  UserCheck,
  Users,
  X,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';
import { DataContext } from '../../context/DataContext.jsx';
import { UserContext } from '../../context/UserContext.jsx';
import { WINDOW_PRESETS } from '../../lib/hotSeatPresets.js';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export default function HotSeatTopBar() {
  const {
    roomCode,
    isHost,
    deck,
    currentCaseIndex,
    currentCase,
    revealed,
    showHistory,
    hotSeatUserId,
    timer,
    currentResponses,
    mySubmission,
    submissionCount,
    setQrModalOpen,
    setPrepDialogOpen,
    setPrepDialogTab,
    setDemoGuideOpen,
    startRoomFromCurrentStudy,
    toggleReveal,
    selectCase,
    toggleHistory,
    callOnResident,
    setCaseTimer,
    toggleTimerPause,
  } = useContext(HotSeatContext);

  const {
    renderingEngine,
    vd,
    activeUsers,
    sharingUser,
    interactionChannel,
  } = useContext(DataContext).data;
  const { userData } = useContext(UserContext).data;

  const [nowMs, setNowMs] = useState(Date.now());
  const [revealCardMinimized, setRevealCardMinimized] = useState(false);

  useEffect(() => {
    setRevealCardMinimized(false);
  }, [currentCaseIndex, revealed]);

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer?.running]);

  const timerDisplaySec = timer?.running && timer?.endsAt
    ? Math.max(0, Math.ceil((timer.endsAt - nowMs) / 1000))
    : timer?.remainingSec || 0;

  const participants = (activeUsers || []).filter((u) => u.user !== userData?.id);
  const hotSeatUser = (activeUsers || []).find((u) => u.user === hotSeatUserId);
  const activeBroadcaster = (activeUsers || []).find((u) => u.user === sharingUser);

  const applyWindowPreset = (preset) => {
    if (!renderingEngine) return;
    const vp = renderingEngine.getViewport('0-vp');
    if (!vp) return;

    let targetWw = preset.ww;
    let targetWc = preset.wc;
    if (targetWw === null || targetWc === null) {
      targetWw = Number(vd?.[0]?.ww) || 400;
      targetWc = Number(vd?.[0]?.wc) || 40;
    } else {
      try {
        const imgId = vp.getCurrentImageId?.();
        const lut = imgId ? cornerstone.metaData.get('modalityLutModule', imgId) : null;
        const slope = Number(lut?.rescaleSlope) || 1;
        const intercept = Number(lut?.rescaleIntercept) || 0;
        if (slope !== 1 || intercept !== 0) {
          targetWw = targetWw / slope;
          targetWc = (targetWc - intercept) / slope;
        }
      } catch {
        // use raw HU
      }
    }

    const voiRange = cornerstone.utilities.windowLevel.toLowHighRange(targetWw, targetWc);
    vp.setProperties({ voiRange, isComputedVOI: false });
    vp.render();

    if (interactionChannel && sharingUser === userData?.id) {
      interactionChannel.send({
        type: 'broadcast',
        event: 'voi-changed',
        payload: { ww: targetWw, wc: targetWc, viewport: '0-vp' },
      });
    }
  };

  const resetViewportCamera = () => {
    const vp = renderingEngine?.getViewport?.('0-vp');
    if (vp) {
      vp.resetCamera?.();
      vp.render();
    }
  };

  const cycleTimer = () => {
    if (!timer?.durationSec) setCaseTimer(60, true);
    else if (timer.durationSec === 60) setCaseTimer(90, true);
    else if (timer.durationSec === 90) setCaseTimer(120, true);
    else setCaseTimer(0, false);
  };

  const handlePickRandomResident = () => {
    if (participants.length === 0) return;
    const pool = participants.filter((p) => p.user !== hotSeatUserId);
    const candidates = pool.length > 0 ? pool : participants;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    callOnResident(picked, true);
  };

  const openQuestionsModal = (tab = 'questions') => {
    setPrepDialogTab(tab);
    setPrepDialogOpen(true);
  };

  const activeQuestion = currentCase?.questions?.[0] || null;
  const responseList = Object.values(currentResponses || {});

  return (
    <>
      {/* ─── UNIFIED TOP BAR (Attending Dock + Right Controls, never collides) ─── */}
      <div className="fixed top-3 left-14 right-3 z-40 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex-1 flex justify-center min-w-0">
          {isHost && (
            <div className="pointer-events-auto hidden md:flex items-center gap-1.5 rounded-2xl border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl max-w-full overflow-x-auto no-scrollbar">
              {!roomCode ? (
                <>
                  <Button
                    size="sm"
                    onClick={startRoomFromCurrentStudy}
                    className="h-8 gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 shrink-0"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Host Hot Seat Room
                  </Button>
                  <div className="h-4 w-px bg-slate-800 mx-0.5 shrink-0" />
                </>
              ) : (
                <>
                  {/* Room Code & QR trigger */}
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600/15 border border-blue-500/30 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-600/25 transition-colors shrink-0"
                    title="Show Room QR & Join Code"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span className="font-mono tracking-wider">{roomCode}</span>
                    <span className="text-[10px] text-blue-400/80 ml-0.5">({participants.length})</span>
                  </button>

                  {/* Deck Navigation */}
                  {deck.length > 0 && (
                    <div className="flex items-center gap-0.5 rounded-xl bg-slate-900/90 border border-slate-800 px-1 py-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={currentCaseIndex <= 0}
                        onClick={() => selectCase(currentCaseIndex - 1)}
                        className="p-1 text-slate-300 hover:text-white disabled:opacity-30"
                        title="Previous Case (Left Arrow)"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="px-2 py-0.5 text-xs font-semibold text-slate-100 hover:text-white whitespace-nowrap"
                          >
                            Case {currentCaseIndex + 1}/{deck.length}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-64 bg-slate-950 border-slate-800 text-slate-100">
                          <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">
                            Morning Rounds Deck
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator className="bg-slate-800" />
                          {deck.map((c, idx) => (
                            <DropdownMenuItem
                              key={c.id || idx}
                              onClick={() => selectCase(idx)}
                              className={`text-xs cursor-pointer flex items-center justify-between ${
                                idx === currentCaseIndex ? 'bg-blue-600/20 text-blue-300 font-semibold' : ''
                              }`}
                            >
                              <span className="truncate">
                                {idx + 1}. {c.finalDiagnosis || c.name}
                              </span>
                              <span className="text-[10px] text-slate-500 ml-2">{c.modality}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <button
                        type="button"
                        disabled={currentCaseIndex >= deck.length - 1}
                        onClick={() => selectCase(currentCaseIndex + 1)}
                        className="p-1 text-slate-300 hover:text-white disabled:opacity-30"
                        title="Next Case (Right Arrow)"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Hot Seat Resident Picker */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className={`h-8 gap-1.5 rounded-xl text-xs font-medium px-2.5 shrink-0 ${
                          activeBroadcaster && activeBroadcaster.user !== userData?.id
                            ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                            : hotSeatUser
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span className="max-w-[110px] truncate">
                          {activeBroadcaster && activeBroadcaster.user !== userData?.id
                            ? `Live: ${activeBroadcaster.name}`
                            : hotSeatUser
                              ? `Hot Seat: ${hotSeatUser.name}`
                              : 'Call Resident'}
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-60 bg-slate-950 border-slate-800 text-slate-100">
                      <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">
                        Hot Seat Control
                      </DropdownMenuLabel>
                      <DropdownMenuItem
                        onClick={handlePickRandomResident}
                        disabled={participants.length === 0}
                        className="text-xs cursor-pointer gap-2 text-amber-300"
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                        Pick Random Resident
                      </DropdownMenuItem>
                      {(sharingUser || hotSeatUserId) && (
                        <DropdownMenuItem
                          onClick={() => callOnResident(null, true)}
                          className="text-xs cursor-pointer gap-2 text-blue-300"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Reclaim Screen Control
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator className="bg-slate-800" />
                      {participants.length === 0 ? (
                        <div className="px-2 py-2 text-[11px] text-slate-500">
                          No residents connected yet. Share room code {roomCode}.
                        </div>
                      ) : (
                        participants.map((p) => (
                          <DropdownMenuItem
                            key={p.user}
                            onClick={() => callOnResident(p, true)}
                            className="text-xs cursor-pointer flex items-center justify-between"
                          >
                            <span className="truncate">
                              {p.name}
                              {p.pgy ? ` (${p.pgy})` : ''}
                            </span>
                            {p.user === hotSeatUserId && (
                              <span className="text-[10px] text-amber-400 font-semibold">Hot Seat</span>
                            )}
                          </DropdownMenuItem>
                        ))
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Timer */}
                  <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900/80 shrink-0">
                    <button
                      type="button"
                      onClick={cycleTimer}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-semibold rounded-xl transition-colors ${
                        timer?.durationSec > 0
                          ? timerDisplaySec === 0
                            ? 'text-red-400'
                            : timerDisplaySec <= 15
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title="Cycle timer (Off / 60s / 90s / 2m)"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {timer?.durationSec > 0 ? formatSeconds(timerDisplaySec) : 'Timer'}
                    </button>
                    {timer?.durationSec > 0 && (
                      <button
                        type="button"
                        onClick={toggleTimerPause}
                        className="pr-2 text-[10px] text-slate-400 hover:text-white"
                        title={timer.running ? 'Pause timer' : 'Resume timer'}
                      >
                        {timer.running ? '❚❚' : '▶'}
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* Clinical History Toggle */}
              <button
                type="button"
                onClick={toggleHistory}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0 ${
                  showHistory
                    ? 'bg-slate-800 text-slate-100 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
                title="Toggle Clinical History (H)"
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Stem</span>
              </button>

              {/* Window / Level Quick Presets */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
                    title="Radiology Window/Level Presets"
                  >
                    <Contrast className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Window</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-48 bg-slate-950 border-slate-800 text-slate-100">
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">
                    Window / Level Presets
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-slate-800" />
                  {WINDOW_PRESETS.map((p) => (
                    <DropdownMenuItem
                      key={p.id}
                      onClick={() => applyWindowPreset(p)}
                      className="text-xs cursor-pointer flex items-center justify-between"
                    >
                      <span>{p.label}</span>
                      {p.ww !== null && (
                        <span className="text-[10px] text-slate-500 font-mono">
                          {p.ww}/{p.wc}
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator className="bg-slate-800" />
                  <DropdownMenuItem onClick={resetViewportCamera} className="text-xs cursor-pointer gap-2">
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Zoom / Pan
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Reveal Answer (Spacebar) */}
              {roomCode && (
                <Button
                  size="sm"
                  onClick={toggleReveal}
                  className={`h-8 gap-1.5 rounded-xl text-xs font-semibold px-3 transition-all shrink-0 ${
                    revealed
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-white hover:bg-slate-200 text-slate-950'
                  }`}
                  title="Reveal or hide answer (Spacebar)"
                >
                  {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{revealed ? 'Hide' : 'Reveal'}</span>
                  {(submissionCount.answers > 0 || submissionCount.boxes > 0) && (
                    <span className="ml-0.5 rounded-full bg-slate-950/15 px-1.5 py-0.2 text-[10px] font-bold">
                      {submissionCount.answers}
                    </span>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* ─── TOP-RIGHT ACTION BUTTONS (Questions + Demo Guide) ─── */}
        <div className="pointer-events-auto shrink-0 flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => openQuestionsModal('questions')}
            className="relative h-9 gap-1.5 rounded-xl border-slate-700/80 bg-slate-950/90 text-slate-100 hover:bg-slate-800 backdrop-blur-md shadow-lg"
            title={isHost ? 'Questions & Case Prep' : 'Answer Question'}
          >
            <Pencil className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline text-xs font-medium">
              {isHost ? 'Prep / Qs' : mySubmission?.submitted ? 'Answered' : 'Answer'}
            </span>
            {!isHost && !mySubmission?.submitted && currentCase && (
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setDemoGuideOpen(true)}
            className="h-9 gap-1.5 rounded-xl border-slate-700/80 bg-slate-950/90 text-slate-200 hover:bg-slate-800 backdrop-blur-md shadow-lg"
          >
            <PlayCircle className="h-3.5 w-3.5 text-slate-300" />
            <span className="hidden sm:inline text-xs font-medium">Demo guide</span>
          </Button>
        </div>
      </div>

      {/* ─── CLINICAL STEM BANNER ─── */}
      {showHistory && currentCase?.clinicalHistory && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 max-w-[90vw] md:max-w-xl pointer-events-auto">
          <div className="rounded-xl border border-slate-700/70 bg-slate-950/80 px-3.5 py-2 backdrop-blur-md shadow-lg flex items-center gap-2.5">
            {currentCase.modality && (
              <span className="rounded-md bg-blue-500/20 border border-blue-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-blue-300 shrink-0">
                {currentCase.modality}
              </span>
            )}
            <p className="text-xs text-slate-100 leading-snug">{currentCase.clinicalHistory}</p>
            {!isHost && timer?.durationSec > 0 && (
              <span
                className={`ml-auto font-mono text-xs font-bold shrink-0 ${
                  timerDisplaySec <= 15 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {formatSeconds(timerDisplaySec)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ─── POST-REVEAL DIAGNOSIS & POLLING CARD ─── */}
      {revealed && currentCase && !revealCardMinimized && (
        <div className="fixed right-3 bottom-16 md:top-16 md:bottom-auto z-30 w-[calc(100vw-24px)] md:w-80 rounded-2xl border border-emerald-500/40 bg-slate-950/92 p-4 shadow-2xl backdrop-blur-xl text-slate-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                Diagnosis Revealed
              </div>
              <h3 className="text-base font-bold text-white mt-0.5">{currentCase.finalDiagnosis}</h3>
            </div>
            <button
              type="button"
              onClick={() => setRevealCardMinimized(true)}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Minimize reveal card"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* MCQ Poll Breakdown */}
          {activeQuestion?.type === 'mcq' && activeQuestion.choices?.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Conference Poll ({responseList.length} {responseList.length === 1 ? 'vote' : 'votes'})
              </div>
              {activeQuestion.choices.map((ch, idx) => {
                const count = responseList.filter((r) => r.selectedChoiceIndex === idx).length;
                const pct = responseList.length > 0 ? Math.round((count / responseList.length) * 100) : 0;
                const isCorrect = idx === activeQuestion.correctChoiceIndex;
                return (
                  <div
                    key={idx}
                    className={`relative overflow-hidden rounded-lg border px-2.5 py-1.5 text-xs ${
                      isCorrect
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 ${
                        isCorrect ? 'bg-emerald-500/20' : 'bg-slate-700/30'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <span className="truncate flex items-center gap-1">
                        {isCorrect && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                        <strong>{String.fromCharCode(65 + idx)}.</strong> {ch}
                      </span>
                      <span className="font-mono text-[11px] shrink-0">
                        {count} ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Free Response Submissions */}
          {(!activeQuestion || activeQuestion.type === 'free') && responseList.length > 0 && (
            <div className="mt-3 space-y-1.5 max-h-32 overflow-y-auto pr-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Resident Reads ({responseList.length})
              </div>
              {responseList.map((r) => (
                <div key={r.userId} className="rounded-lg bg-slate-900/70 border border-slate-800 px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-sky-300">
                    {r.userName}
                    {r.pgy ? ` (${r.pgy})` : ''}:
                  </span>{' '}
                  <span className="text-slate-200">{r.answerText || '(Box marked only)'}</span>
                </div>
              ))}
            </div>
          )}

          {/* Teaching Pearls */}
          {currentCase.teachingPearls?.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Teaching Pearls
              </div>
              <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                {currentCase.teachingPearls.map((pearl, idx) => (
                  <li key={idx}>{pearl}</li>
                ))}
              </ul>
            </div>
          )}

          {currentCase.attribution && (
            <div className="mt-2.5 pt-2 border-t border-slate-800/70 text-[10px] text-slate-500">
              Source: {currentCase.attribution}
            </div>
          )}

          {isHost && deck.length > 1 && currentCaseIndex < deck.length - 1 && (
            <Button
              size="sm"
              onClick={() => selectCase(currentCaseIndex + 1)}
              className="mt-3 w-full bg-white text-slate-950 hover:bg-slate-200 text-xs font-semibold"
            >
              Next Case ({currentCaseIndex + 2}/{deck.length}) →
            </Button>
          )}
        </div>
      )}

      {/* Minimized Reveal Pill */}
      {revealed && currentCase && revealCardMinimized && (
        <button
          type="button"
          onClick={() => setRevealCardMinimized(false)}
          className="fixed right-3 top-16 z-30 rounded-full border border-emerald-500/40 bg-emerald-950/90 px-3 py-1.5 text-xs font-semibold text-emerald-300 shadow-lg hover:bg-emerald-900"
        >
          Show Teaching Card ({currentCase.finalDiagnosis})
        </button>
      )}
    </>
  );
}
