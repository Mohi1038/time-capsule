"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export type MascotState =
  | "idle"
  | "greeting"
  | "waiting"
  | "writing"
  | "recording"
  | "sealing"
  | "sleeping"
  | "waking"
  | "celebrating";

interface MascotContextValue {
  state: MascotState;
  whisper: string | null;
  audioLevel: number;
  setMascotState: (state: MascotState, whisper?: string | null) => void;
  setAudioLevel: (level: number) => void;
}

const MascotContext = createContext<MascotContextValue>({
  state: "idle",
  whisper: null,
  audioLevel: 0,
  setMascotState: () => {},
  setAudioLevel: () => {},
});

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MascotState>("idle");
  const [whisper, setWhisper] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const setMascotState = useCallback(
    (nextState: MascotState, nextWhisper?: string | null) => {
      setState(nextState);
      if (nextWhisper !== undefined) {
        setWhisper(nextWhisper);
      }
    },
    []
  );

  return (
    <MascotContext.Provider
      value={{ state, whisper, audioLevel, setMascotState, setAudioLevel }}
    >
      {children}
    </MascotContext.Provider>
  );
}

export function useMascot() {
  return useContext(MascotContext);
}
