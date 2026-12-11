import { useState, useContext, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Trash2,
  Plus,
  BoxSelect,
  Sparkles,
  Home,
  CheckCircle2,
  UserCheck,
  Radio,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';
import { UserContext, UserDispatchContext } from '../../context/UserContext.jsx';
import { PGY_LEVELS, createStandardQuestion } from '../../lib/hotSeatPresets.js';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

export default function HotSeatQuestionsModal() {
  const {
    roomCode,
    joinUrl,
    isHost,
    currentCase,
    revealed,
    mySubmission,
    prepDialogOpen,
    prepDialogTab,
    setPrepDialogOpen,
    setPrepDialogTab,
    setBoxDrawMode,
    startRoomFromCurrentStudy,
    updateCurrentCase,
    submitAnswer,
  } = useContext(HotSeatContext);

  const { userData } = useContext(UserContext).data;
  const { userDispatch } = useContext(UserDispatchContext);
  const navigate = useNavigate();

  // Share copy state
  const [copiedLink, setCopiedLink] = useState(false);

  // Resident answer state
  const [selectedChoice, setSelectedChoice] = useState(mySubmission?.selectedChoiceIndex ?? null);
  const [answerText, setAnswerText] = useState(mySubmission?.answerText ?? '');

  useEffect(() => {
    setSelectedChoice(mySubmission?.selectedChoiceIndex ?? null);
    setAnswerText(mySubmission?.answerText ?? '');
  }, [currentCase?.id, mySubmission?.selectedChoiceIndex, mySubmission?.answerText]);

  // Attending question builder state
  const [qType, setQType] = useState('free'); // 'free' | 'mcq'
  const [qPrompt, setQPrompt] = useState('');
  const [qExpected, setQExpected] = useState('');
  const [qChoices, setQChoices] = useState(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);

  // Profile state
  const [profileName, setProfileName] = useState(userData?.displayName || '');
  const [profilePgy, setProfilePgy] = useState(userData?.pgy || '');

  useEffect(() => {
    setProfileName(userData?.displayName || '');
    setProfilePgy(userData?.pgy || '');
  }, [userData?.displayName, userData?.pgy]);

  const activeQuestion = currentCase?.questions?.[0] || null;
  const answerBoxesCount = currentCase?.answerBoxes?.length || 0;
  const residentBoxesCount = mySubmission?.boxes?.length || 0;

  const handleAddQuestion = () => {
    if (!qPrompt.trim()) return;
    const newQ = {
      id: `q-${Date.now()}`,
      type: qType,
      prompt: qPrompt.trim(),
      choices: qType === 'mcq' ? qChoices.map((c, i) => c.trim() || `Option ${String.fromCharCode(65 + i)}`) : [],
      correctChoiceIndex: qType === 'mcq' ? qCorrectIdx : null,
      expectedAnswer: qExpected.trim(),
    };
    updateCurrentCase((curr) => ({
      ...curr,
      questions: [...(curr.questions || []), newQ],
    }));
    setQPrompt('');
    setQExpected('');
    setQChoices(['', '', '', '']);
    setQCorrectIdx(0);
  };

  const handleDeleteQuestion = (qId) => {
    updateCurrentCase((curr) => ({
      ...curr,
      questions: (curr.questions || []).filter((q) => q.id !== qId),
    }));
  };

  const handleSaveProfile = () => {
    userDispatch({
      type: 'update_profile',
      payload: { name: profileName.trim(), pgy: profilePgy },
    });
  };

  return (
    <Dialog open={prepDialogOpen} onOpenChange={setPrepDialogOpen}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] bg-slate-950 text-slate-100 border border-slate-800 p-0 overflow-hidden">
        <div className="p-6 pb-3 border-b border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white">
              {isHost ? 'Hot Seat Conference Controls' : 'Submit Your Read'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              {isHost
                ? 'Manage room sharing, case questions, answer boxes, and teaching notes.'
                : 'Review clinical history, mark the lesion, and lock in your impression.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <Tabs
          value={prepDialogTab}
          onValueChange={setPrepDialogTab}
          className="flex flex-col flex-1 overflow-hidden px-6 pb-6 pt-3"
        >
          <TabsList className={`grid w-full ${isHost ? 'grid-cols-3' : 'grid-cols-2'} bg-slate-900 text-slate-400`}>
            {isHost && <TabsTrigger value="share" className="data-[state=active]:bg-slate-800 data-[state=active]:text-white">Share</TabsTrigger>}
            <TabsTrigger value="questions" className="data-[state=active]:bg-slate-800 data-[state=active]:text-white">{isHost ? 'Questions' : 'Answer Case'}</TabsTrigger>
            <TabsTrigger value="setting" className="data-[state=active]:bg-slate-800 data-[state=active]:text-white">Setting</TabsTrigger>
          </TabsList>

          {/* ─── ATTENDING SHARE TAB ─── */}
          {isHost && (
            <TabsContent value="share" className="mt-4 space-y-4">
              {roomCode ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center space-y-3">
                  <div className="inline-flex rounded-xl bg-white p-2.5">
                    <QRCodeSVG value={joinUrl} size={156} />
                  </div>
                  <div className="text-2xl font-bold font-mono tracking-[0.22em] text-white">
                    {roomCode.split('').join(' ')}
                  </div>
                  <div className="flex gap-2">
                    <Input value={joinUrl} readOnly className="text-xs bg-slate-950 border-slate-800" />
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(joinUrl);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 1800);
                      }}
                    >
                      {copiedLink ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-center space-y-3">
                  <Radio className="h-8 w-8 text-blue-400 mx-auto" />
                  <div>
                    <h4 className="font-semibold text-sm text-white">Start Live Hot Seat Room</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Generate a 5-letter room code and QR code in one click so residents can join from their phones — no login needed.
                    </p>
                  </div>
                  <Button onClick={startRoomFromCurrentStudy} className="w-full bg-blue-600 hover:bg-blue-500 text-white">
                    Generate Room Code & QR
                  </Button>
                </div>
              )}
            </TabsContent>
          )}

          {/* ─── QUESTIONS / ANSWER CASE TAB ─── */}
          <TabsContent value="questions" className="mt-3 overflow-hidden">
            <ScrollArea className="max-h-[60vh] pr-3">
              {isHost ? (
                <div className="space-y-4 pb-2">
                  {/* Bounding Box Authoring */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-100">Answer Bounding Boxes</p>
                        <p className="text-[11px] text-slate-400">
                          Draw on the image after closing this dialog — each box saves automatically.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                        onClick={() => {
                          setBoxDrawMode('answer');
                          setPrepDialogOpen(false);
                        }}
                      >
                        <BoxSelect className="h-3.5 w-3.5" />
                        Draw ({answerBoxesCount})
                      </Button>
                    </div>
                  </div>

                  {/* Clinical Stem & Diagnosis */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3.5 space-y-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-300">Clinical Stem (shown before Spacebar reveal)</Label>
                      <Input
                        value={currentCase?.clinicalHistory || ''}
                        onChange={(e) => updateCurrentCase({ clinicalHistory: e.target.value })}
                        placeholder="e.g., 28yo F with RLQ pain, fever, WBC 14k"
                        className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-300">Final Diagnosis (hidden until Spacebar)</Label>
                      <Input
                        value={currentCase?.finalDiagnosis || ''}
                        onChange={(e) => updateCurrentCase({ finalDiagnosis: e.target.value })}
                        placeholder="e.g., Acute Appendicitis"
                        className="h-8 text-xs bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-300">Teaching Pearls (one per line)</Label>
                      <Textarea
                        value={(currentCase?.teachingPearls || []).join('\n')}
                        onChange={(e) =>
                          updateCurrentCase({
                            teachingPearls: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                          })
                        }
                        rows={2}
                        placeholder="Key findings, mimics, or follow-up recommendations..."
                        className="text-xs bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  {/* Existing Questions List */}
                  {(currentCase?.questions || []).map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/40 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-100">
                            {idx + 1}. {q.prompt}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {q.type === 'mcq' ? 'Multiple choice' : 'Free response'}
                          </Badge>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-slate-400 hover:text-red-400"
                          onClick={() => handleDeleteQuestion(q.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {q.type === 'mcq' && q.choices?.length > 0 && (
                        <div className="space-y-1 pl-2 text-xs">
                          {q.choices.map((ch, cIdx) => (
                            <div
                              key={cIdx}
                              className={
                                cIdx === q.correctChoiceIndex
                                  ? 'text-emerald-400 font-semibold flex items-center gap-1'
                                  : 'text-slate-400'
                              }
                            >
                              <span>
                                {String.fromCharCode(65 + cIdx)}. {ch}
                              </span>
                              {cIdx === q.correctChoiceIndex && <Check className="h-3.5 w-3.5" />}
                            </div>
                          ))}
                        </div>
                      )}
                      {q.type === 'free' && q.expectedAnswer && (
                        <p className="text-xs text-emerald-400/90 pl-2">Expected: {q.expectedAnswer}</p>
                      )}
                    </div>
                  ))}

                  {/* New Question Builder */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">Add Question</span>
                      <button
                        type="button"
                        onClick={() => {
                          updateCurrentCase((curr) => ({
                            ...curr,
                            questions: [...(curr.questions || []), createStandardQuestion('free')],
                          }));
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                      >
                        <Sparkles className="h-3 w-3" />
                        Quick Hot Seat Prompt
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-950 p-1 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setQType('free')}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                          qType === 'free' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Free response
                      </button>
                      <button
                        type="button"
                        onClick={() => setQType('mcq')}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                          qType === 'mcq' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Multiple choice
                      </button>
                    </div>

                    <Input
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      placeholder="Question prompt (e.g., Most likely diagnosis?)"
                      className="text-xs bg-slate-950 border-slate-800"
                    />

                    {qType === 'free' ? (
                      <Textarea
                        value={qExpected}
                        onChange={(e) => setQExpected(e.target.value)}
                        placeholder="Expected answer (optional)"
                        rows={2}
                        className="text-xs bg-slate-950 border-slate-800"
                      />
                    ) : (
                      <div className="space-y-1.5">
                        {qChoices.map((ch, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setQCorrectIdx(i)}
                              title="Mark as correct answer"
                              className={`h-6 w-6 rounded-full text-[11px] font-bold border flex items-center justify-center ${
                                qCorrectIdx === i
                                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                  : 'bg-slate-950 border-slate-700 text-slate-400'
                              }`}
                            >
                              {String.fromCharCode(65 + i)}
                            </button>
                            <Input
                              value={ch}
                              onChange={(e) => {
                                const next = [...qChoices];
                                next[i] = e.target.value;
                                setQChoices(next);
                              }}
                              placeholder={`Choice ${String.fromCharCode(65 + i)}`}
                              className="h-8 text-xs bg-slate-950 border-slate-800"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Button size="sm" onClick={handleAddQuestion} disabled={!qPrompt.trim()} className="gap-1.5">
                        <Plus className="h-3.5 w-3.5" />
                        Add question
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                /* ─── RESIDENT ANSWER VIEW ─── */
                <div className="space-y-4 pb-2">
                  {currentCase?.clinicalHistory && (
                    <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400 mb-1">
                        Clinical History
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{currentCase.clinicalHistory}</p>
                    </div>
                  )}

                  {/* Bounding Box Shortcut */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-100">Localize Finding</p>
                      <p className="text-[11px] text-slate-400">
                        {residentBoxesCount > 0
                          ? `${residentBoxesCount} box${residentBoxesCount > 1 ? 'es' : ''} marked on image`
                          : 'Draw a box on the abnormality before submitting'}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 border-sky-500/40 text-sky-400 hover:bg-sky-500/10"
                      onClick={() => {
                        setBoxDrawMode('resident');
                        setPrepDialogOpen(false);
                      }}
                    >
                      <BoxSelect className="h-3.5 w-3.5" />
                      Draw Box
                    </Button>
                  </div>

                  {/* Active Question */}
                  {activeQuestion ? (
                    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-3.5">
                      <p className="text-sm font-semibold text-white">{activeQuestion.prompt}</p>

                      {activeQuestion.type === 'mcq' && activeQuestion.choices?.length > 0 ? (
                        <div className="space-y-2">
                          {activeQuestion.choices.map((ch, idx) => {
                            const isSelected = selectedChoice === idx;
                            const isCorrect = revealed && activeQuestion.correctChoiceIndex === idx;
                            const isWrongPick = revealed && isSelected && !isCorrect;
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={revealed}
                                onClick={() => setSelectedChoice(idx)}
                                className={`w-full text-left rounded-lg border px-3 py-2 text-xs font-medium transition-all flex items-center justify-between ${
                                  isCorrect
                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                                    : isWrongPick
                                      ? 'border-red-500 bg-red-500/15 text-red-300'
                                      : isSelected
                                        ? 'border-blue-500 bg-blue-500/15 text-white'
                                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                                }`}
                              >
                                <span>
                                  <strong className="mr-2">{String.fromCharCode(65 + idx)}.</strong>
                                  {ch}
                                </span>
                                {isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <Textarea
                          value={answerText}
                          onChange={(e) => setAnswerText(e.target.value)}
                          disabled={revealed}
                          placeholder="Type your primary finding and differential diagnosis..."
                          rows={3}
                          className="text-xs bg-slate-950 border-slate-800"
                        />
                      )}

                      {!revealed && (
                        <Button
                          onClick={() => {
                            submitAnswer({
                              selectedChoiceIndex: activeQuestion.type === 'mcq' ? selectedChoice : null,
                              answerText: activeQuestion.type === 'free' ? answerText : '',
                            });
                            setPrepDialogOpen(false);
                          }}
                          disabled={
                            activeQuestion.type === 'mcq' ? selectedChoice === null : !answerText.trim()
                          }
                          className="w-full bg-blue-600 hover:bg-blue-500 text-white"
                        >
                          {mySubmission?.submitted ? 'Update Answer' : 'Submit Answer'}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-3.5">
                      <p className="text-sm font-semibold text-white">Your Differential / Impression</p>
                      <Textarea
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        disabled={revealed}
                        placeholder="Type your finding and most likely diagnosis..."
                        rows={3}
                        className="text-xs bg-slate-950 border-slate-800"
                      />
                      {!revealed && (
                        <Button
                          onClick={() => {
                            submitAnswer({ selectedChoiceIndex: null, answerText });
                            setPrepDialogOpen(false);
                          }}
                          disabled={!answerText.trim()}
                          className="w-full bg-blue-600 hover:bg-blue-500 text-white"
                        >
                          Submit Answer
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Post-Reveal Teaching Takeaways */}
                  {revealed && currentCase && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Revealed Diagnosis
                      </div>
                      <p className="text-sm font-bold text-white">{currentCase.finalDiagnosis}</p>
                      {currentCase.teachingPearls?.length > 0 && (
                        <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                          {currentCase.teachingPearls.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* ─── SETTINGS & PROFILE TAB ─── */}
          <TabsContent value="setting" className="mt-4 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <UserCheck className="h-4 w-4 text-blue-400" />
                Conference Display Name & Level
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-slate-400">Your Name</Label>
                <Input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g., Dr. Patel or Maya Chen"
                  className="h-9 text-xs bg-slate-950 border-slate-800"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-slate-400">Training Level / Role</Label>
                <div className="flex flex-wrap gap-1.5">
                  {PGY_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setProfilePgy(profilePgy === lvl ? '' : lvl)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                        profilePgy === lvl
                          ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <Button size="sm" onClick={handleSaveProfile} className="w-full">
                Save Name & Level
              </Button>
            </div>

            <Button
              variant="ghost"
              className="w-full justify-start gap-2 text-slate-300 hover:text-white border border-slate-800"
              onClick={() => {
                setPrepDialogOpen(false);
                navigate('/');
              }}
            >
              <Home className="h-4 w-4" />
              Return to Case Library (Home)
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
