import { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { DataContext, DataDispatchContext } from './DataContext.jsx';
import { UserContext } from './UserContext.jsx';
import {
  buildDemoDeck,
  enrichStudyForHotSeat,
  generateRoomCode,
  loadHostSession,
  loadLocalDeck,
  saveCasePrep,
  saveHostSession,
  saveLocalDeck,
} from '../lib/hotSeatPresets.js';

export const HotSeatContext = createContext({});

function stripSpoilersFromCase(c, revealed) {
  if (!c) return null;
  if (revealed) return c;
  return {
    id: c.id,
    studyId: c.studyId,
    name: 'Unknown Conference Case',
    url_params: c.url_params,
    modality: c.modality,
    subspecialty: c.subspecialty,
    clinicalHistory: c.clinicalHistory,
    questions: (c.questions || []).map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      choices: q.choices || [],
    })),
  };
}

function getInitialHotSeatBoot() {
  const params = new URLSearchParams(window.location.search);
  const rawRoom = params.get('room');
  const roomCode = rawRoom ? rawRoom.trim().toUpperCase() : null;
  const hostFlag = params.get('host') === '1';
  const isDemo = params.get('demo') === '1';
  const useDeck = params.get('deck') === '1';

  const savedHost = roomCode ? loadHostSession(roomCode) : null;
  const isHost = Boolean(hostFlag || (roomCode && savedHost?.isHost) || (!roomCode && !params.get('s')));

  return { roomCode, isHost, isDemo, useDeck, savedHost };
}

export function HotSeatProvider({ children }) {
  const { data: viewboxData } = useContext(DataContext);
  const { dispatch: dataDispatch } = useContext(DataDispatchContext);
  const { userData, supabaseClient } = useContext(UserContext).data;

  const boot = useMemo(() => getInitialHotSeatBoot(), []);

  const [roomCode, setRoomCode] = useState(boot.roomCode);
  const [isHost, setIsHost] = useState(boot.isHost);
  const [deck, setDeck] = useState(() => {
    if (boot.savedHost?.deck?.length) return boot.savedHost.deck;
    if (boot.useDeck) {
      const localDeck = loadLocalDeck();
      if (localDeck.length > 0) return localDeck.map((c, idx) => enrichStudyForHotSeat(c, idx));
    }
    if (boot.isDemo) {
      return buildDemoDeck([]);
    }
    // Single study opened directly via URL params
    const params = new URLSearchParams(window.location.search);
    if (params.get('vd.0.s.pf') || params.get('m')) {
      const cleanParams = new URLSearchParams(window.location.search);
      cleanParams.delete('room');
      cleanParams.delete('host');
      cleanParams.delete('demo');
      cleanParams.delete('deck');
      const title = params.get('caseTitle') || 'Active Conference Case';
      return [
        enrichStudyForHotSeat({
          id: params.get('caseId') || 'active-study',
          name: title,
          url_params: cleanParams.toString(),
        }),
      ];
    }
    return [];
  });

  const [currentCaseIndex, setCurrentCaseIndex] = useState(boot.savedHost?.currentCaseIndex || 0);
  const [revealed, setRevealed] = useState(Boolean(boot.savedHost?.revealed));
  const [showHistory, setShowHistory] = useState(boot.savedHost?.showHistory ?? true);
  const [hotSeatUserId, setHotSeatUserId] = useState(boot.savedHost?.hotSeatUserId || null);
  const [timer, setTimer] = useState(
    boot.savedHost?.timer || { durationSec: 0, running: false, endsAt: null, remainingSec: 0 }
  );
  const [responsesByCase, setResponsesByCase] = useState(boot.savedHost?.responsesByCase || {});
  const [mySubmissionByCase, setMySubmissionByCase] = useState({});
  const [submissionCount, setSubmissionCount] = useState({ answers: 0, boxes: 0 });
  const [boxDrawMode, setBoxDrawMode] = useState(null); // null | 'resident' | 'answer'
  const [qrModalOpen, setQrModalOpen] = useState(() => Boolean(boot.roomCode && boot.isHost && boot.isDemo));
  const [prepDialogOpen, setPrepDialogOpen] = useState(false);
  const [prepDialogTab, setPrepDialogTab] = useState('share');
  const [demoGuideOpen, setDemoGuideOpen] = useState(false);

  const channelRef = useRef(null);
  const lastLoadedParamsRef = useRef(null);
  const stateRef = useRef({});

  const currentCase = deck[currentCaseIndex] || null;
  const currentResponses = useMemo(
    () => responsesByCase[currentCaseIndex] || {},
    [responsesByCase, currentCaseIndex]
  );
  const mySubmission = mySubmissionByCase[currentCaseIndex] || {
    selectedChoiceIndex: null,
    answerText: '',
    boxes: [],
    submitted: false,
  };

  // Keep latest state in ref for broadcast listeners
  stateRef.current = {
    roomCode,
    isHost,
    deck,
    currentCaseIndex,
    revealed,
    showHistory,
    hotSeatUserId,
    timer,
    responsesByCase,
  };

  // Load current case into DataContext whenever deck[currentCaseIndex] changes
  useEffect(() => {
    const targetParams = currentCase?.url_params;
    if (!targetParams) return;
    if (lastLoadedParamsRef.current === targetParams) return;
    lastLoadedParamsRef.current = targetParams;
    dataDispatch({ type: 'load_study_params', payload: { url_params: targetParams } });
  }, [currentCase?.url_params, dataDispatch]);

  // Persist host state to localStorage so refresh does not drop the room
  useEffect(() => {
    if (isHost && roomCode && deck.length > 0) {
      saveHostSession(roomCode, {
        isHost: true,
        deck,
        currentCaseIndex,
        revealed,
        showHistory,
        hotSeatUserId,
        timer,
        responsesByCase,
      });
    }
  }, [isHost, roomCode, deck, currentCaseIndex, revealed, showHistory, hotSeatUserId, timer, responsesByCase]);

  // Compute submission counts for current case
  useEffect(() => {
    if (isHost) {
      const vals = Object.values(currentResponses);
      const answers = vals.filter((r) => r.selectedChoiceIndex !== null || (r.answerText || '').trim().length > 0).length;
      const boxes = vals.reduce((acc, r) => acc + (r.boxes?.length || 0), 0);
      setSubmissionCount({ answers, boxes });
    }
  }, [isHost, currentResponses]);

  const buildSyncPayload = useCallback(
    (override = {}) => {
      const s = { ...stateRef.current, ...override };
      const activeCase = s.deck[s.currentCaseIndex] || null;
      const caseResponses = s.responsesByCase[s.currentCaseIndex] || {};
      const vals = Object.values(caseResponses);
      return {
        deckCount: s.deck.length,
        currentCaseIndex: s.currentCaseIndex,
        caseData: stripSpoilersFromCase(activeCase, s.revealed),
        revealed: s.revealed,
        showHistory: s.showHistory,
        hotSeatUserId: s.hotSeatUserId,
        timer: s.timer,
        submissionCount: {
          answers: vals.filter((r) => r.selectedChoiceIndex !== null || (r.answerText || '').trim().length > 0).length,
          boxes: vals.reduce((acc, r) => acc + (r.boxes?.length || 0), 0),
        },
        responses: s.revealed ? caseResponses : undefined,
      };
    },
    []
  );

  const broadcastState = useCallback(
    (override = {}) => {
      if (!channelRef.current || !stateRef.current.isHost) return;
      channelRef.current.send({
        type: 'broadcast',
        event: 'sync-state',
        payload: buildSyncPayload(override),
      });
    },
    [buildSyncPayload]
  );

  // Connect to Hot Seat Realtime channel when roomCode is active
  useEffect(() => {
    if (!supabaseClient || !roomCode || !userData?.id) return;

    const channel = supabaseClient.channel(`hotseat-room-${roomCode}`, {
      config: { broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'request-state' }, () => {
      if (stateRef.current.isHost) {
        channel.send({
          type: 'broadcast',
          event: 'sync-state',
          payload: buildSyncPayload(),
        });
      }
    });

    channel.on('broadcast', { event: 'sync-state' }, ({ payload }) => {
      if (stateRef.current.isHost || !payload) return;
      setCurrentCaseIndex(payload.currentCaseIndex ?? 0);
      setRevealed(Boolean(payload.revealed));
      setShowHistory(payload.showHistory ?? true);
      setHotSeatUserId(payload.hotSeatUserId || null);
      if (payload.timer) setTimer(payload.timer);
      if (payload.submissionCount) setSubmissionCount(payload.submissionCount);

      if (payload.caseData) {
        setDeck((prev) => {
          const next = [...prev];
          while (next.length <= (payload.currentCaseIndex ?? 0)) next.push(null);
          next[payload.currentCaseIndex ?? 0] = payload.caseData;
          return next;
        });
      }
      if (payload.revealed && payload.responses) {
        setResponsesByCase((prev) => ({
          ...prev,
          [payload.currentCaseIndex ?? 0]: payload.responses,
        }));
      }
    });

    channel.on('broadcast', { event: 'reveal-state' }, ({ payload }) => {
      if (stateRef.current.isHost || !payload) return;
      setRevealed(Boolean(payload.revealed));
      if (payload.caseData) {
        setDeck((prev) => {
          const next = [...prev];
          next[payload.caseIndex ?? stateRef.current.currentCaseIndex] = payload.caseData;
          return next;
        });
      }
      if (payload.responses) {
        setResponsesByCase((prev) => ({
          ...prev,
          [payload.caseIndex ?? stateRef.current.currentCaseIndex]: payload.responses,
        }));
      }
    });

    channel.on('broadcast', { event: 'assign-hot-seat' }, ({ payload }) => {
      if (!payload) return;
      setHotSeatUserId(payload.targetUserId || null);
      if (payload.targetUserId === userData.id) {
        toast.success("You're in the Hot Seat! Tap the bottom-left button to drive the conference screen.", {
          duration: 5000,
        });
      } else if (payload.targetName) {
        toast.info(`${payload.targetName} is in the Hot Seat`);
      }
    });

    channel.on('broadcast', { event: 'timer-state' }, ({ payload }) => {
      if (!stateRef.current.isHost && payload) {
        setTimer(payload);
      }
    });

    channel.on('broadcast', { event: 'submit-response' }, ({ payload }) => {
      if (!stateRef.current.isHost || !payload?.userId) return;
      const idx = payload.caseIndex ?? stateRef.current.currentCaseIndex;
      setResponsesByCase((prev) => {
        const nextForCase = {
          ...(prev[idx] || {}),
          [payload.userId]: payload,
        };
        const updated = { ...prev, [idx]: nextForCase };
        const vals = Object.values(nextForCase);
        const counts = {
          answers: vals.filter((r) => r.selectedChoiceIndex !== null || (r.answerText || '').trim().length > 0).length,
          boxes: vals.reduce((acc, r) => acc + (r.boxes?.length || 0), 0),
        };
        channel.send({
          type: 'broadcast',
          event: 'submission-counts',
          payload: { caseIndex: idx, counts },
        });
        return updated;
      });
      if (payload.submitted) {
        const label = payload.pgy ? `${payload.userName} (${payload.pgy})` : payload.userName;
        toast(`${label} locked in an answer`, { duration: 2000 });
      }
    });

    channel.on('broadcast', { event: 'submission-counts' }, ({ payload }) => {
      if (stateRef.current.isHost || !payload) return;
      if (payload.caseIndex === stateRef.current.currentCaseIndex && payload.counts) {
        setSubmissionCount(payload.counts);
      }
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        if (stateRef.current.isHost) {
          channel.send({
            type: 'broadcast',
            event: 'sync-state',
            payload: buildSyncPayload(),
          });
        } else {
          channel.send({
            type: 'broadcast',
            event: 'request-state',
            payload: { userId: userData.id },
          });
        }
      }
    });

    channelRef.current = channel;

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, [supabaseClient, roomCode, userData?.id, buildSyncPayload]);

  // Ensure DataContext connects to the room channel if not already connected
  useEffect(() => {
    if (roomCode && userData?.id && viewboxData.sessionId !== roomCode) {
      dataDispatch({
        type: 'start_hotseat_room',
        payload: { roomCode, ownerId: isHost ? userData.id : '' },
      });
    }
  }, [roomCode, userData?.id, isHost, viewboxData.sessionId, dataDispatch]);

  // Host Action: Start a Hot Seat Room from any currently open study
  const startRoomFromCurrentStudy = useCallback(() => {
    const newCode = roomCode || generateRoomCode();
    let activeDeck = deck;
    if (activeDeck.length === 0) {
      const cleanParams = new URLSearchParams(window.location.search);
      cleanParams.delete('room');
      cleanParams.delete('host');
      activeDeck = [
        enrichStudyForHotSeat({
          id: 'live-study',
          name: 'Morning Rounds Case',
          url_params: cleanParams.toString(),
        }),
      ];
      setDeck(activeDeck);
      setCurrentCaseIndex(0);
    }

    setRoomCode(newCode);
    setIsHost(true);
    setQrModalOpen(true);

    const url = new URL(window.location.href);
    url.searchParams.set('room', newCode);
    url.searchParams.set('host', '1');
    window.history.replaceState({}, '', url.toString());

    dataDispatch({
      type: 'start_hotseat_room',
      payload: { roomCode: newCode, ownerId: userData?.id || '' },
    });

    toast.success(`Hot Seat room ${newCode} is live!`);
    return newCode;
  }, [roomCode, deck, dataDispatch, userData?.id]);

  // Host Action: Toggle Reveal (Spacebar)
  const toggleReveal = useCallback(() => {
    if (!isHost) return;
    const nextRevealed = !stateRef.current.revealed;
    setRevealed(nextRevealed);
    if (channelRef.current) {
      const idx = stateRef.current.currentCaseIndex;
      const activeCase = stateRef.current.deck[idx] || null;
      channelRef.current.send({
        type: 'broadcast',
        event: 'reveal-state',
        payload: {
          caseIndex: idx,
          revealed: nextRevealed,
          caseData: nextRevealed ? activeCase : stripSpoilersFromCase(activeCase, false),
          responses: nextRevealed ? stateRef.current.responsesByCase[idx] || {} : undefined,
        },
      });
    }
  }, [isHost]);

  // Host Action: Switch Case in Deck
  const selectCase = useCallback(
    (index) => {
      if (!isHost) return;
      if (index < 0 || index >= stateRef.current.deck.length) return;
      setCurrentCaseIndex(index);
      setRevealed(false);
      setBoxDrawMode(null);
      const resetTimer = { durationSec: 0, running: false, endsAt: null, remainingSec: 0 };
      setTimer(resetTimer);
      broadcastState({
        currentCaseIndex: index,
        revealed: false,
        timer: resetTimer,
      });
    },
    [isHost, broadcastState]
  );

  // Host Action: Toggle Clinical History visibility
  const toggleHistory = useCallback(() => {
    if (!isHost) return;
    const next = !stateRef.current.showHistory;
    setShowHistory(next);
    broadcastState({ showHistory: next });
  }, [isHost, broadcastState]);

  // Host Action: Call on a Resident (Put in Hot Seat + optionally give live control)
  const callOnResident = useCallback(
    (targetUser, giveLiveControl = true) => {
      if (!isHost) return;
      const targetId = targetUser?.user || null;
      const targetName = targetUser?.pgy ? `${targetUser.name} (${targetUser.pgy})` : targetUser?.name || '';
      setHotSeatUserId(targetId);

      if (giveLiveControl) {
        dataDispatch({
          type: 'assign_sharing_user',
          payload: { targetUserId: targetId, actorId: userData?.id || 'host' },
        });
      }

      if (channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'assign-hot-seat',
          payload: { targetUserId: targetId, targetName },
        });
      }

      if (targetId) {
        toast.success(`Called ${targetName} to the Hot Seat`);
      } else {
        toast.info('Attending reclaimed screen control');
      }
    },
    [isHost, dataDispatch, userData?.id]
  );

  // Host Action: Timer control
  const setCaseTimer = useCallback(
    (durationSec, autoStart = true) => {
      if (!isHost) return;
      const nextTimer =
        durationSec > 0
          ? {
              durationSec,
              running: autoStart,
              endsAt: autoStart ? Date.now() + durationSec * 1000 : null,
              remainingSec: durationSec,
            }
          : { durationSec: 0, running: false, endsAt: null, remainingSec: 0 };
      setTimer(nextTimer);
      if (channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'timer-state',
          payload: nextTimer,
        });
      }
    },
    [isHost]
  );

  const toggleTimerPause = useCallback(() => {
    if (!isHost || timer.durationSec <= 0) return;
    let nextTimer;
    if (timer.running) {
      const rem = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
      nextTimer = { ...timer, running: false, endsAt: null, remainingSec: rem };
    } else {
      const rem = timer.remainingSec > 0 ? timer.remainingSec : timer.durationSec;
      nextTimer = { ...timer, running: true, endsAt: Date.now() + rem * 1000, remainingSec: rem };
    }
    setTimer(nextTimer);
    if (channelRef.current) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'timer-state',
        payload: nextTimer,
      });
    }
  }, [isHost, timer]);

  // Host Action: Update current case prep (history, diagnosis, pearls, questions, answerBoxes)
  const updateCurrentCase = useCallback(
    (updater) => {
      if (!isHost) return;
      setDeck((prev) => {
        const idx = stateRef.current.currentCaseIndex;
        const curr = prev[idx];
        if (!curr) return prev;
        const updatedCase = typeof updater === 'function' ? updater(curr) : { ...curr, ...updater };
        const nextDeck = [...prev];
        nextDeck[idx] = updatedCase;

        saveCasePrep(updatedCase.studyId || updatedCase.id || updatedCase.name, {
          modality: updatedCase.modality,
          subspecialty: updatedCase.subspecialty,
          clinicalHistory: updatedCase.clinicalHistory,
          finalDiagnosis: updatedCase.finalDiagnosis,
          teachingPearls: updatedCase.teachingPearls,
          questions: updatedCase.questions,
          answerBoxes: updatedCase.answerBoxes,
        });

        // Also update local saved deck if present
        const saved = loadLocalDeck();
        if (saved.some((s) => s.id === updatedCase.id || s.name === updatedCase.name)) {
          saveLocalDeck(
            saved.map((s) => (s.id === updatedCase.id || s.name === updatedCase.name ? updatedCase : s))
          );
        }

        setTimeout(() => {
          broadcastState({ deck: nextDeck });
        }, 0);

        return nextDeck;
      });
    },
    [isHost, broadcastState]
  );

  // Resident Action: Add / clear bounding box
  const addBox = useCallback(
    (box) => {
      if (isHost && boxDrawMode === 'answer') {
        updateCurrentCase((curr) => ({
          ...curr,
          answerBoxes: [...(curr.answerBoxes || []), { ...box, isAnswerKey: true }],
        }));
        toast.success('Answer bounding box saved');
        return;
      }

      const idx = stateRef.current.currentCaseIndex;
      setMySubmissionByCase((prev) => {
        const currentSub = prev[idx] || { selectedChoiceIndex: null, answerText: '', boxes: [], submitted: false };
        const nextBoxes = [...(currentSub.boxes || []), { ...box, isAnswerKey: false }];
        const nextSub = { ...currentSub, boxes: nextBoxes };

        const payload = {
          caseIndex: idx,
          userId: userData?.id || 'anon',
          userName: userData?.displayName || userData?.email || 'Resident',
          pgy: userData?.pgy || '',
          ...nextSub,
          submittedAt: Date.now(),
        };

        if (channelRef.current && !isHost) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'submit-response',
            payload,
          });
        } else if (isHost && userData?.id) {
          setResponsesByCase((rPrev) => ({
            ...rPrev,
            [idx]: { ...(rPrev[idx] || {}), [userData.id]: payload },
          }));
        }

        return { ...prev, [idx]: nextSub };
      });
    },
    [isHost, boxDrawMode, updateCurrentCase, userData]
  );

  const clearMyBoxes = useCallback(() => {
    if (isHost && boxDrawMode === 'answer') {
      updateCurrentCase((curr) => ({ ...curr, answerBoxes: [] }));
      return;
    }
    const idx = stateRef.current.currentCaseIndex;
    setMySubmissionByCase((prev) => {
      const currentSub = prev[idx] || { selectedChoiceIndex: null, answerText: '', boxes: [], submitted: false };
      const nextSub = { ...currentSub, boxes: [] };
      const payload = {
        caseIndex: idx,
        userId: userData?.id || 'anon',
        userName: userData?.displayName || userData?.email || 'Resident',
        pgy: userData?.pgy || '',
        ...nextSub,
        submittedAt: Date.now(),
      };
      if (channelRef.current && !isHost) {
        channelRef.current.send({ type: 'broadcast', event: 'submit-response', payload });
      }
      return { ...prev, [idx]: nextSub };
    });
  }, [isHost, boxDrawMode, updateCurrentCase, userData]);

  // Resident Action: Submit MCQ / Free response answer
  const submitAnswer = useCallback(
    ({ selectedChoiceIndex = null, answerText = '' }) => {
      const idx = stateRef.current.currentCaseIndex;
      setMySubmissionByCase((prev) => {
        const currentSub = prev[idx] || { boxes: [] };
        const nextSub = {
          ...currentSub,
          selectedChoiceIndex,
          answerText,
          submitted: true,
        };
        const payload = {
          caseIndex: idx,
          userId: userData?.id || 'anon',
          userName: userData?.displayName || userData?.email || 'Resident',
          pgy: userData?.pgy || '',
          ...nextSub,
          submittedAt: Date.now(),
        };

        if (channelRef.current && !isHost) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'submit-response',
            payload,
          });
        } else if (isHost && userData?.id) {
          setResponsesByCase((rPrev) => ({
            ...rPrev,
            [idx]: { ...(rPrev[idx] || {}), [userData.id]: payload },
          }));
        }

        return { ...prev, [idx]: nextSub };
      });
      toast.success('Answer submitted!');
    },
    [isHost, userData]
  );

  // Global keyboard shortcuts for Host (Space = Reveal/Hide, H = History, Arrows = Prev/Next case)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      if (prepDialogOpen || qrModalOpen || demoGuideOpen) {
        if (e.key === 'Escape') {
          setPrepDialogOpen(false);
          setQrModalOpen(false);
          setDemoGuideOpen(false);
        }
        return;
      }

      if (e.code === 'Space' && isHost && roomCode) {
        e.preventDefault();
        toggleReveal();
      } else if ((e.key === 'h' || e.key === 'H') && isHost) {
        e.preventDefault();
        toggleHistory();
      } else if (e.key === 'ArrowRight' && isHost && deck.length > 1) {
        if (currentCaseIndex < deck.length - 1) selectCase(currentCaseIndex + 1);
      } else if (e.key === 'ArrowLeft' && isHost && deck.length > 1) {
        if (currentCaseIndex > 0) selectCase(currentCaseIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isHost,
    roomCode,
    prepDialogOpen,
    qrModalOpen,
    demoGuideOpen,
    deck.length,
    currentCaseIndex,
    toggleReveal,
    toggleHistory,
    selectCase,
  ]);

  const joinUrl = useMemo(() => {
    if (!roomCode) return '';
    return `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
  }, [roomCode]);

  const value = {
    roomCode,
    joinUrl,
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
    boxDrawMode,
    qrModalOpen,
    prepDialogOpen,
    prepDialogTab,
    demoGuideOpen,
    setBoxDrawMode,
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
    updateCurrentCase,
    addBox,
    clearMyBoxes,
    submitAnswer,
  };

  return <HotSeatContext.Provider value={value}>{children}</HotSeatContext.Provider>;
}
