import { useEffect, useRef, useState } from "react";
import { CloudRain, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

function createRainBuffer(context: AudioContext): AudioBuffer {
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let brownNoise = 0;

  for (let index = 0; index < length; index += 1) {
    const whiteNoise = Math.random() * 2 - 1;
    brownNoise = (brownNoise + whiteNoise * 0.08) / 1.08;
    data[index] = brownNoise * 3.2;
  }

  return buffer;
}

export function RainSoundToggle() {
  const [enabled, setEnabled] = useState(false);
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
      }
      sourceRef.current?.stop();
      sourceRef.current?.disconnect();
      gainRef.current?.disconnect();
      void contextRef.current?.close();
    };
  }, []);

  const toggleRainSound = async () => {
    if (enabled) {
      const context = contextRef.current;
      const gain = gainRef.current;
      const source = sourceRef.current;

      if (context && gain && source) {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(0, context.currentTime, 0.12);
        stopTimerRef.current = window.setTimeout(() => {
          source.stop();
          source.disconnect();
          gain.disconnect();
          void context.close();
          contextRef.current = null;
          sourceRef.current = null;
          gainRef.current = null;
        }, 500);
      }
      setEnabled(false);
      return;
    }

    const AudioContextConstructor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;

    const context = new AudioContextConstructor();
    await context.resume();
    const source = context.createBufferSource();
    const gain = context.createGain();

    source.buffer = createRainBuffer(context);
    source.loop = true;
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.setTargetAtTime(0.13, context.currentTime, 0.35);
    source.connect(gain);
    gain.connect(context.destination);
    source.start();

    contextRef.current = context;
    sourceRef.current = source;
    gainRef.current = gain;
    setEnabled(true);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => void toggleRainSound()}
      aria-pressed={enabled}
      title={enabled ? "Desligar som de chuva" : "Ligar som de chuva"}
      className="nk-rain-toggle w-full justify-start gap-2 rounded-xl px-3 text-xs font-semibold"
    >
      {enabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
      <span className="flex-1 text-left">{enabled ? "Chuva sonora ativa" : "Ativar som de chuva"}</span>
      <CloudRain size={14} className={enabled ? "text-cyan-300" : "text-sidebar-foreground/40"} />
    </Button>
  );
}