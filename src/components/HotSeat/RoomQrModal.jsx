import { useState, useContext } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Users, X, Sparkles } from 'lucide-react';
import { HotSeatContext } from '../../context/HotSeatContext.jsx';
import { DataContext } from '../../context/DataContext.jsx';
import { UserContext } from '../../context/UserContext.jsx';
import { Button } from '@/components/ui/button';

export default function RoomQrModal() {
  const {
    roomCode,
    joinUrl,
    isHost,
    qrModalOpen,
    setQrModalOpen,
    deck,
    currentCaseIndex,
  } = useContext(HotSeatContext);
  const { activeUsers } = useContext(DataContext).data;
  const { userData } = useContext(UserContext).data;

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!qrModalOpen || !roomCode || !isHost) return null;

  const spacedCode = roomCode.split('').join(' ');
  const participants = (activeUsers || []).filter((u) => u.user !== userData?.id);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(joinUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-950/95 p-7 text-center shadow-2xl">
        <button
          type="button"
          onClick={() => setQrModalOpen(false)}
          className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors"
          aria-label="Close room code modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-[11px] font-bold uppercase tracking-widest text-blue-400 mb-4">
          Morning Hot Seat Rounds
        </div>

        <div className="mx-auto inline-flex rounded-2xl bg-white p-3.5 shadow-lg">
          <QRCodeSVG value={joinUrl} size={184} />
        </div>

        <div className="mt-5 text-3xl font-bold tracking-[0.22em] text-white font-mono">
          {spacedCode}
        </div>

        <div className="mt-3 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCode ? 'Copied code' : 'Copy code'}
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Copied link' : 'Copy link'}
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-400 leading-relaxed">
          Scan the QR, or type the code on the home page.
          <br />
          This screen stays the conference host.
        </p>

        {/* Live participant counter */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2.5">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
            <Users className="h-3.5 w-3.5 text-blue-400" />
            <span>
              {participants.length === 0
                ? 'Waiting for residents to join...'
                : `${participants.length} ${participants.length === 1 ? 'resident' : 'residents'} connected`}
            </span>
          </div>
          {participants.length > 0 && (
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {participants.slice(0, 6).map((p) => (
                <span
                  key={p.user}
                  className="inline-flex items-center rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-200 border border-slate-700"
                >
                  {p.name}
                  {p.pgy ? ` · ${p.pgy}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        {deck.length > 0 && (
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <Sparkles className="h-3 w-3 text-blue-400" />
            <span>
              Case {currentCaseIndex + 1} of {deck.length} ready
            </span>
          </div>
        )}

        <Button
          onClick={() => setQrModalOpen(false)}
          className="mt-5 w-full bg-white text-slate-950 hover:bg-slate-200 font-semibold"
        >
          Start Rounds
        </Button>
      </div>
    </div>
  );
}
