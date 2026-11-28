'use client';

import { useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';

interface VoiceMicButtonProps {
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function speakReplyText(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const clean = text.replace(/```[\s\S]*?```/g, ' Code block omitted. ').slice(0, 1200);
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = 1.02;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeakingText(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export default function VoiceMicButton({ onTranscript, onError }: VoiceMicButtonProps) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function startMediaRecorderFallback() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          onError?.('No audio captured. Speak closer to the mic and click Stop.');
          return;
        }
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice.webm');
          const res = await fetch('/api/intelligence/voice/transcribe', {
            method: 'POST',
            body: fd,
          });
          const data = (await res.json().catch(() => null)) as {
            text?: string;
            error?: string;
          } | null;
          if (res.ok && data?.text) {
            onTranscript(data.text);
          } else {
            onError?.(data?.error || 'Could not transcribe voice input.');
          }
        } catch {
          onError?.('Voice transcription request failed.');
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      onError?.('Microphone permission denied or no microphone detected.');
    }
  }

  async function toggleMic() {
    if (transcribing) return;

    if (recording) {
      recognitionRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    onError?.('');

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      onError?.('Microphone requires HTTPS. Open the app over https:// to use voice input.');
      return;
    }

    // Explicitly request mic permission via getUserMedia first so mobile PWAs
    // trigger the native OS/browser permission prompt reliably.
    if (navigator.mediaDevices?.getUserMedia) {
      let permState: PermissionState | 'unknown' = 'unknown';
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          permState = status.state;
        }
      } catch {
        // Safari/some WebViews do not support querying microphone permission
      }

      if (permState === 'denied') {
        onError?.(
          'Microphone is set to "Block" for this site. Tap the lock/tune icon in your address bar (or App Info → Permissions on mobile PWA) and set Microphone to Allow, then reload.'
        );
        return;
      }

      try {
        const probeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        probeStream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        const name = err instanceof Error ? err.name : 'UnknownError';
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          onError?.('No microphone detected on this device.');
          return;
        }
        if (name === 'NotReadableError' || name === 'TrackStartError') {
          onError?.(
            'Your microphone is currently in use by another app or disabled in Windows/OS Sound settings.'
          );
          return;
        }
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          onError?.(
            'Microphone access was denied by the browser or OS. Check site permissions (lock icon) and Windows/Phone Privacy → Microphone.'
          );
          return;
        }
        onError?.(`Microphone error (${name}). Check browser/OS microphone settings.`);
        return;
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (ev) => {
          const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
          if (transcript) onTranscript(transcript);
        };
        rec.onerror = (ev) => {
          setRecording(false);
          if (
            ev.error === 'network' ||
            ev.error === 'service-not-allowed' ||
            ev.error === 'not-allowed'
          ) {
            // Many mobile PWAs allow getUserMedia + MediaRecorder even when SpeechRecognition is restricted
            void startMediaRecorderFallback();
          } else if (ev.error === 'no-speech') {
            onError?.('No speech detected. Try speaking clearly.');
          } else {
            onError?.(`Voice input error: ${ev.error}`);
          }
        };
        rec.onend = () => {
          setRecording(false);
        };
        recognitionRef.current = rec;
        rec.start();
        setRecording(true);
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    await startMediaRecorderFallback();
  }

  return (
    <button
      type="button"
      className={`zd-intel-mic-orb ${recording ? 'is-recording' : ''}`}
      onClick={() => void toggleMic()}
      title={recording ? 'Stop voice input' : 'Voice dictation'}
      aria-label={recording ? 'Stop voice input' : 'Start voice dictation'}
    >
      {transcribing ? (
        <Loader2 size={15} className="animate-spin" />
      ) : recording ? (
        <Square size={13} fill="currentColor" />
      ) : (
        <Mic size={15} />
      )}
    </button>
  );
}
