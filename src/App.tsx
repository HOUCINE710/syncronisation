import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowRight, 
  Send, 
  Plus, 
  RefreshCw, 
  MessageSquare, 
  Activity, 
  Terminal,
  Zap,
  Info
} from 'lucide-react';

// Types
interface Process {
  id: string;
  clock: number;
  highlight: boolean;
}

interface Message {
  id: string;
  from: string;
  to: string;
  timestamp: number;
  progress: number; // 0 to 1
  status: 'flying' | 'delivered';
}

interface LogEntry {
  id: string;
  text: string;
  time: string;
  type: 'internal' | 'send' | 'receive' | 'system';
}

const PROCESS_IDS = ['P1', 'P2', 'P3'];

export default function App() {
  const [processes, setProcesses] = useState<Process[]>(
    PROCESS_IDS.map(id => ({ id, clock: 0, highlight: false }))
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedSenderId, setSelectedSenderId] = useState<string | null>(null);
  
  const processRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (text: string, type: LogEntry['type']) => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      type
    };
    setLogs(prev => [...prev, entry]);
  };

  const highlightProcess = (id: string) => {
    setProcesses(prev => prev.map(p => p.id === id ? { ...p, highlight: true } : p));
    setTimeout(() => {
      setProcesses(prev => prev.map(p => p.id === id ? { ...p, highlight: false } : p));
    }, 500);
  };

  const handleInternalEvent = (id: string) => {
    setProcesses(prev => prev.map(p => {
      if (p.id === id) {
        const newClock = p.clock + 1;
        addLog(`${id} internal event → clock = ${newClock}`, 'internal');
        highlightProcess(id);
        return { ...p, clock: newClock };
      }
      return p;
    }));
  };

  const handleStartSend = (id: string) => {
    setSelectedSenderId(id);
    addLog(`${id} selecting target for message...`, 'system');
  };

  const handleCancelSend = () => {
    setSelectedSenderId(null);
  };

  const handleConfirmSend = (fromId: string, toId: string) => {
    if (fromId === toId) return;

    let sentTimestamp = 0;
    setProcesses(prev => prev.map(p => {
      if (p.id === fromId) {
        sentTimestamp = p.clock + 1;
        addLog(`${fromId} sending message to ${toId} (timestamp = ${sentTimestamp})`, 'send');
        highlightProcess(fromId);
        return { ...p, clock: sentTimestamp };
      }
      return p;
    }));

    const newMessage: Message = {
      id: Math.random().toString(36).substr(2, 9),
      from: fromId,
      to: toId,
      timestamp: sentTimestamp,
      progress: 0,
      status: 'flying'
    };

    setMessages(prev => [...prev, newMessage]);
    setSelectedSenderId(null);
  };

  const handleMessageArrival = (msgId: string) => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: 'delivered' } : m));
    // Log arrival internally
    setMessages(currentMsgs => {
      const msg = currentMsgs.find(m => m.id === msgId);
      if (msg) {
        addLog(`Message from ${msg.from} arrived at ${msg.to} (pending receipt)`, 'system');
      }
      return currentMsgs;
    });
  };

  const handleReceiveMessage = (processId: string) => {
    setMessages(currentMsgs => {
      const msgIndex = currentMsgs.findIndex(m => m.to === processId && m.status === 'delivered');
      if (msgIndex === -1) return currentMsgs;

      const msg = currentMsgs[msgIndex];
      
      setProcesses(prev => prev.map(p => {
        if (p.id === processId) {
          const newClock = Math.max(p.clock, msg.timestamp) + 1;
          addLog(`${p.id} received message from ${msg.from} → clock updated to ${newClock}`, 'receive');
          highlightProcess(p.id);
          return { ...p, clock: newClock };
        }
        return p;
      }));

      return currentMsgs.filter((_, i) => i !== msgIndex);
    });
  };

  const resetAll = () => {
    setProcesses(PROCESS_IDS.map(id => ({ id, clock: 0, highlight: false })));
    setMessages([]);
    setLogs([]);
    setSelectedSenderId(null);
    addLog('System reset', 'system');
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-100">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">Lamport Clock Simulator</h1>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={resetAll}
            className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
          >
            Reset Simulator
          </button>
          <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-200 rounded-full text-xs font-medium text-slate-500">
            <span>Status:</span>
            <span className="flex h-2 w-2 rounded-full bg-emerald-500"></span>
            <span>Active</span>
          </div>
        </div>
      </header>

      {/* Main Simulation Area */}
      <main className="flex-1 flex flex-col items-center justify-center gap-12 p-12 overflow-hidden relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <AnimatePresence>
            {messages.filter(m => m.status === 'flying').map((msg) => (
              <MessageFlyer 
                key={msg.id} 
                message={msg} 
                fromEl={processRefs.current[msg.from]} 
                toEl={processRefs.current[msg.to]} 
                onArrival={() => handleMessageArrival(msg.id)}
              />
            ))}
          </AnimatePresence>
        </div>

        <div className="flex gap-8 justify-center items-stretch z-10">
          {processes.map((process) => (
            <div key={process.id}>
              <ProcessCard 
                process={process} 
                isSender={selectedSenderId === process.id}
                isTargeting={selectedSenderId !== null && selectedSenderId !== process.id}
                pendingCount={messages.filter(m => m.to === process.id && m.status === 'delivered').length}
                onInternal={() => handleInternalEvent(process.id)}
                onSend={() => handleStartSend(process.id)}
                onReceive={() => handleReceiveMessage(process.id)}
                onConfirm={(toId) => handleConfirmSend(selectedSenderId!, toId)}
                onCancel={handleCancelSend}
                setRef={(el) => processRefs.current[process.id] = el}
              />
            </div>
          ))}
        </div>
      </main>
      
      {/* Footer / Logs Section */}
      <footer className="h-64 bg-white border-t border-slate-200 p-6 flex gap-6 shrink-0">
        <div className="w-1/4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Rules of Clock Sync</h2>
          <ul className="text-[11px] text-slate-500 space-y-1">
            <li className="flex gap-2"><span>1.</span><span>Local event increments clock by 1.</span></li>
            <li className="flex gap-2"><span>2.</span><span>Sending adds timestamp T = Current + 1.</span></li>
            <li className="flex gap-2"><span>3.</span><span>Receiving: Max(Current, T) + 1.</span></li>
          </ul>
        </div>
        
        <div className="flex-1 bg-slate-50 rounded-xl border border-slate-200 p-4 relative overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <Terminal className="w-3 h-3" />
              Event Logs
            </div>
            {logs.length > 0 && (
              <span className="text-[9px] text-slate-400 font-mono">Count: {logs.length}</span>
            )}
          </div>
          <div className="log-area overflow-y-auto flex-1 space-y-1 font-mono text-[10px] text-slate-600">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center opacity-40">
                System Ready. Initiate events to see synchronization.
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="flex gap-2 group">
                  <span className="text-slate-400 shrink-0 select-none">[{log.time}]</span>
                  <span className={`
                    ${log.type === 'internal' ? 'text-blue-600 font-medium' : ''}
                    ${log.type === 'send' ? 'text-indigo-600 font-medium' : ''}
                    ${log.type === 'receive' ? 'text-emerald-600 font-medium' : ''}
                    ${log.type === 'system' ? 'text-slate-400 italic font-medium' : ''}
                  `}>
                    {log.text}
                  </span>
                </div>
              ))
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      </footer>
    </div>
  );
}

function ProcessCard({ 
  process, 
  isSender, 
  isTargeting,
  pendingCount,
  onInternal, 
  onSend, 
  onReceive,
  onConfirm,
  onCancel,
  setRef 
}: { 
  process: Process;
  isSender: boolean;
  isTargeting: boolean;
  pendingCount: number;
  onInternal: () => void;
  onSend: () => void;
  onReceive: () => void;
  onConfirm: (id: string) => void;
  onCancel: () => void;
  setRef: (el: HTMLDivElement | null) => void;
}) {
  const getProcessStyles = () => {
    switch (process.id) {
      case 'P1': return 'border-t-blue-500 text-blue-600';
      case 'P2': return 'border-t-emerald-500 text-emerald-600';
      case 'P3': return 'border-t-indigo-500 text-indigo-600';
      default: return 'border-t-slate-500 text-slate-600';
    }
  };

  const getLabelId = () => {
    switch (process.id) {
      case 'P1': return 'NODE_01';
      case 'P2': return 'NODE_02';
      case 'P3': return 'NODE_03';
      default: return 'NODE_XX';
    }
  };

  const getFullName = () => {
    switch (process.id) {
      case 'P1': return 'Process One';
      case 'P2': return 'Process Two';
      case 'P3': return 'Process Three';
      default: return 'Process';
    }
  };

  return (
    <div 
      ref={setRef}
      className={`
        process-card bg-white rounded-[20px] shadow-sm border border-slate-200 p-6 w-[280px] shrink-0 transition-all duration-300 border-t-4
        ${getProcessStyles()}
        ${process.highlight ? 'shadow-xl -translate-y-2 ring-2 ring-indigo-100' : ''}
        ${isSender ? 'ring-4 ring-indigo-100 scale-[1.02] border-indigo-400' : ''}
        ${isTargeting ? 'cursor-pointer hover:border-indigo-400 hover:bg-slate-50 scale-[1.02]' : ''}
      `}
      onClick={() => isTargeting && onConfirm(process.id)}
    >
      <div className="flex justify-between items-center mb-6">
        <span className="text-xs font-bold uppercase tracking-widest">{getFullName()}</span>
        <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono">{getLabelId()}</span>
      </div>

      <div className="text-center mb-8">
        <div className={`text-6xl font-black tracking-tighter transition-all duration-300 ${process.highlight ? 'scale-110 text-indigo-600' : 'text-slate-800'}`}>
          {process.clock}
        </div>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">Current Tick</p>
      </div>

      <div className="space-y-2">
        {!isSender && !isTargeting ? (
          <>
            <button 
              onClick={(e) => { e.stopPropagation(); onInternal(); }}
              className="w-full py-3 px-4 bg-slate-800 text-white text-xs font-bold rounded-xl uppercase tracking-widest hover:bg-slate-700 transition-all active:scale-95 shadow-sm"
              title="Increment local clock"
            >
              Internal Event
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); onSend(); }}
              className="w-full py-3 px-4 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-xl uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95"
              title="Send message"
            >
              Send Message
            </button>
            {pendingCount > 0 && (
              <button 
                onClick={(e) => { e.stopPropagation(); onReceive(); }}
                className="w-full py-3 px-4 bg-indigo-50 border border-indigo-200 text-indigo-600 text-xs font-bold rounded-xl uppercase tracking-widest hover:bg-indigo-100 animate-pulse transition-all active:scale-95 flex items-center justify-center gap-2"
                title={`${pendingCount} message(s) waiting`}
              >
                <div className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce" />
                Receive ({pendingCount})
              </button>
            )}
          </>
        ) : isSender ? (
          <div className="py-4 text-center">
            <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest animate-bounce mb-2">Select Destination</p>
            <button 
              onClick={(e) => { e.stopPropagation(); onCancel(); }}
              className="text-[10px] text-slate-400 hover:text-slate-600 underline uppercase tracking-tighter"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="py-6 flex flex-col items-center justify-center bg-indigo-50 border-2 border-dashed border-indigo-200 rounded-xl">
             <ArrowRight className="w-8 h-8 text-indigo-300 mb-2" />
             <span className="text-[10px] font-black text-indigo-600 uppercase">Target Node</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface MessageFlyerProps {
  message: Message;
  fromEl: HTMLDivElement | null;
  toEl: HTMLDivElement | null;
  onArrival: () => void;
}

const MessageFlyer: React.FC<MessageFlyerProps> = ({ 
  message, 
  fromEl, 
  toEl, 
  onArrival 
}) => {
  const [coords, setCoords] = useState<{ x1: number, y1: number, x2: number, y2: number } | null>(null);

  useEffect(() => {
    if (fromEl && toEl) {
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      const parentRect = fromEl.parentElement?.parentElement?.getBoundingClientRect();

      if (parentRect) {
        setCoords({
          x1: fromRect.left + fromRect.width / 2 - parentRect.left,
          y1: fromRect.top + fromRect.height / 2 - parentRect.top,
          x2: toRect.left + toRect.width / 2 - parentRect.left,
          y2: toRect.top + toRect.height / 2 - parentRect.top,
        });
      }
    }
  }, [fromEl, toEl]);

  if (!coords) return null;

  return (
    <div className="absolute inset-0 z-0">
      <svg className="w-full h-full overflow-visible">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Curved connection path */}
        <motion.path 
          d={`M ${coords.x1} ${coords.y1} Q ${(coords.x1 + coords.x2) / 2} ${Math.min(coords.y1, coords.y2) - 100} ${coords.x2} ${coords.y2}`}
          stroke="rgba(99, 102, 241, 0.15)"
          strokeWidth="2"
          strokeDasharray="6 4"
          fill="none"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
        />
        
        {/* The traveling message */}
        <motion.g
          initial={{ offset: 0, opacity: 0 }}
          animate={{ 
            offset: 1, 
            opacity: [0, 1, 1, 0],
          }}
          transition={{ 
            duration: 1.5, 
            ease: "easeInOut",
            opacity: { times: [0, 0.1, 0.9, 1] }
          }}
          style={{
            offsetPath: `path("M ${coords.x1} ${coords.y1} Q ${(coords.x1 + coords.x2) / 2} ${Math.min(coords.y1, coords.y2) - 100} ${coords.x2} ${coords.y2}")`,
            offsetRotate: "auto"
          }}
          onAnimationComplete={onArrival}
        >
          {/* Glowing pulse */}
          <circle 
            r="12" 
            fill="rgba(99, 102, 241, 0.3)"
            filter="url(#glow)"
          />
          <circle r="6" fill="#6366f1" />
          
          {/* Timestamp badge */}
          <foreignObject x="-25" y="-40" width="50" height="24">
            <div className="flex items-center justify-center">
              <span className="bg-slate-800 text-white text-[9px] font-bold px-2 py-0.5 rounded shadow-lg border border-slate-700 font-mono">
                T:{message.timestamp}
              </span>
            </div>
          </foreignObject>
        </motion.g>
      </svg>
    </div>
  );
};
