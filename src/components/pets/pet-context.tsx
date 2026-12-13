"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PetCompanion, PetSpecies } from "@/lib/types";
import type { PetBond, PetDramaEvent } from "@/lib/pets/pet-social";
import { DEFAULT_PETS } from "@/lib/types";
import { useAuth } from "@/components/providers/auth-provider";
import { PET_COLOR_OPTIONS, PET_SPECIES_META } from "./pet-sprite";

const GUEST_SPECIES: PetSpecies[] = ["cat", "bunny", "fox", "puppy", "bird"];

function pickRandomGuestPet(): PetCompanion {
  const species =
    GUEST_SPECIES[Math.floor(Math.random() * GUEST_SPECIES.length)];
  const names = PET_SPECIES_META[species].suggestedNames;
  const name = names[Math.floor(Math.random() * names.length)];
  const swatch =
    PET_COLOR_OPTIONS[Math.floor(Math.random() * PET_COLOR_OPTIONS.length)];
  return {
    id: `guest-pet-${species}`,
    name,
    species,
    color: swatch.hex,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

const GUEST_PET_SESSION_KEY = "tc-guest-pet-v1";
const LOCAL_PETS_PREFIX = "tc-pets-v1:";
const LOCAL_ENABLED_PREFIX = "tc-pets-enabled-v1:";
const LOCAL_BONDS_PREFIX = "tc-pet-bonds-v1:";
const LOCAL_DRAMA_PREFIX = "tc-pet-drama-v1:";

function getOrCreateSessionGuestPet(): PetCompanion {
  try {
    const raw = window.sessionStorage.getItem(GUEST_PET_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PetCompanion;
      if (parsed && parsed.species && parsed.name && parsed.color) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  const created = pickRandomGuestPet();
  try {
    window.sessionStorage.setItem(GUEST_PET_SESSION_KEY, JSON.stringify(created));
  } catch {
    // Ignore storage errors
  }
  return created;
}

interface PetContextValue {
  pets: PetCompanion[];
  guestRandomPet: PetCompanion | null;
  petsEnabled: boolean;
  bonds: PetBond[];
  dramaLog: PetDramaEvent[];
  saving: boolean;
  gatherNonce: number;
  dramaNonce: number;
  tourActive: boolean;
  openMenuNonce: number;
  replayTourNonce: number;
  setPetsEnabled: (enabled: boolean) => Promise<void>;
  addPet: (input: {
    species: PetSpecies;
    name?: string;
    color?: string;
  }) => Promise<PetCompanion | null>;
  togglePet: (id: string) => Promise<void>;
  renamePet: (id: string, name: string) => Promise<void>;
  updatePetColor: (id: string, color: string) => Promise<void>;
  removePet: (id: string) => Promise<void>;
  recordBondUpdate: (nextBond: PetBond) => void;
  applyExternalBondUpdates: (updates: PetBond[]) => void;
  addDramaEvent: (event: Omit<PetDramaEvent, "id" | "createdAt">) => void;
  triggerGather: () => void;
  triggerStirDrama: () => void;
  setTourActive: (active: boolean) => void;
  requestOpenPetMenu: () => void;
  triggerReplayTour: () => void;
}

const PetContext = createContext<PetContextValue>({
  pets: DEFAULT_PETS,
  guestRandomPet: null,
  petsEnabled: true,
  bonds: [],
  dramaLog: [],
  saving: false,
  gatherNonce: 0,
  dramaNonce: 0,
  tourActive: false,
  openMenuNonce: 0,
  replayTourNonce: 0,
  setPetsEnabled: async () => {},
  addPet: async () => null,
  togglePet: async () => {},
  renamePet: async () => {},
  updatePetColor: async () => {},
  removePet: async () => {},
  recordBondUpdate: () => {},
  applyExternalBondUpdates: () => {},
  addDramaEvent: () => {},
  triggerGather: () => {},
  triggerStirDrama: () => {},
  setTourActive: () => {},
  requestOpenPetMenu: () => {},
  triggerReplayTour: () => {},
});

export function PetProvider({ children }: { children: React.ReactNode }) {
  const { user, refresh } = useAuth();
  const [guestRandomPet, setGuestRandomPet] = useState<PetCompanion | null>(
    null
  );
  const [optimisticPets, setOptimisticPets] = useState<PetCompanion[] | null>(
    null
  );
  const [optimisticEnabled, setOptimisticEnabled] = useState<boolean | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [gatherNonce, setGatherNonce] = useState(0);
  const [dramaNonce, setDramaNonce] = useState(0);
  const [tourActive, setTourActive] = useState(false);
  const [openMenuNonce, setOpenMenuNonce] = useState(0);
  const [replayTourNonce, setReplayTourNonce] = useState(0);
  const [bondsByPair, setBondsByPair] = useState<Record<string, PetBond>>({});
  const [dramaLog, setDramaLog] = useState<PetDramaEvent[]>([]);
  const saveTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);

  const isGuestOrSample = !user || Boolean(user.isDemoAccount);
  const storageScope = user && !user.isDemoAccount ? user.id : "guest";
  const petsStorageKey = `${LOCAL_PETS_PREFIX}${storageScope}`;
  const enabledStorageKey = `${LOCAL_ENABLED_PREFIX}${storageScope}`;
  const bondsStorageKey = `${LOCAL_BONDS_PREFIX}${storageScope}`;
  const dramaStorageKey = `${LOCAL_DRAMA_PREFIX}${storageScope}`;

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setGuestRandomPet((prev) => prev ?? getOrCreateSessionGuestPet());
      if (isGuestOrSample) {
        setBondsByPair({});
        setDramaLog([]);
        return;
      }
      try {
        const storedBonds = window.localStorage.getItem(bondsStorageKey);
        const storedDrama = window.localStorage.getItem(dramaStorageKey);

        if (storedBonds) {
          const parsedBonds = JSON.parse(storedBonds) as Record<string, PetBond>;
          setBondsByPair(
            parsedBonds && typeof parsedBonds === "object" ? parsedBonds : {}
          );
        } else {
          setBondsByPair({});
        }
        if (storedDrama) {
          const parsedDrama = JSON.parse(storedDrama) as PetDramaEvent[];
          setDramaLog(Array.isArray(parsedDrama) ? parsedDrama.slice(0, 10) : []);
        } else {
          setDramaLog([]);
        }
      } catch {
        setBondsByPair({});
        setDramaLog([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isGuestOrSample, bondsStorageKey, dramaStorageKey]);

  const pets = useMemo(
    () =>
      !isGuestOrSample
        ? optimisticPets ?? user?.pets ?? DEFAULT_PETS
        : guestRandomPet
        ? [guestRandomPet]
        : [],
    [isGuestOrSample, user, optimisticPets, guestRandomPet]
  );
  const petsEnabled = !isGuestOrSample
    ? optimisticEnabled ?? user?.petsEnabled ?? true
    : true;

  const persist = useCallback(
    async (nextPets: PetCompanion[], nextEnabled: boolean) => {
      if (isGuestOrSample) return;

      try {
        window.localStorage.setItem(petsStorageKey, JSON.stringify(nextPets));
        window.localStorage.setItem(enabledStorageKey, String(nextEnabled));
      } catch {
        // Ignore storage errors
      }

      setOptimisticPets(nextPets);
      setOptimisticEnabled(nextEnabled);
      setSaving(true);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      const reqId = ++requestSeqRef.current;

      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pets: nextPets,
            petsEnabled: nextEnabled,
          }),
        });
        if (res.ok && reqId === requestSeqRef.current) {
          await refresh();
        }
      } finally {
        if (reqId === requestSeqRef.current) {
          setSaving(false);
          setOptimisticPets(null);
          setOptimisticEnabled(null);
        }
      }
    },
    [isGuestOrSample, refresh, petsStorageKey, enabledStorageKey]
  );

  const setPetsEnabled = useCallback(
    async (enabled: boolean) => {
      await persist(pets, enabled);
    },
    [pets, persist]
  );

  const addPet = useCallback(
    async (input: { species: PetSpecies; name?: string; color?: string }) => {
      if (pets.length >= 6) return null;
      const meta = PET_SPECIES_META[input.species];
      const usedNames = new Set(pets.map((p) => p.name));
      const fallbackName =
        meta.suggestedNames.find((n) => !usedNames.has(n)) ??
        `${input.species} ${pets.length + 1}`;
      const cleanName =
        input.name?.trim().toLowerCase().slice(0, 24) || fallbackName;
      const color =
        input.color ||
        PET_COLOR_OPTIONS[pets.length % PET_COLOR_OPTIONS.length].hex;

      const nextPet: PetCompanion = {
        id: `pet-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        name: cleanName,
        species: input.species,
        color,
        enabled: true,
        createdAt: new Date().toISOString(),
      };
      const nextPets = [...pets, nextPet];
      await persist(nextPets, true);
      return nextPet;
    },
    [pets, persist]
  );

  const togglePet = useCallback(
    async (id: string) => {
      const nextPets = pets.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      );
      await persist(nextPets, petsEnabled);
    },
    [pets, petsEnabled, persist]
  );

  const renamePet = useCallback(
    async (id: string, name: string) => {
      const clean = name.trim().toLowerCase().slice(0, 24);
      if (!clean) return;
      const nextPets = pets.map((p) => (p.id === id ? { ...p, name: clean } : p));
      await persist(nextPets, petsEnabled);
    },
    [pets, petsEnabled, persist]
  );

  const updatePetColor = useCallback(
    async (id: string, color: string) => {
      const nextPets = pets.map((p) => (p.id === id ? { ...p, color } : p));
      await persist(nextPets, petsEnabled);
    },
    [pets, petsEnabled, persist]
  );

  const removePet = useCallback(
    async (id: string) => {
      const nextPets = pets.filter((p) => p.id !== id);
      setBondsByPair((prev) => {
        const next: Record<string, PetBond> = {};
        for (const [key, bond] of Object.entries(prev)) {
          if (bond.petAId !== id && bond.petBId !== id) {
            next[key] = bond;
          }
        }
        try {
          window.localStorage.setItem(bondsStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
      await persist(nextPets, petsEnabled);
    },
    [pets, petsEnabled, persist, bondsStorageKey]
  );

  const recordBondUpdate = useCallback(
    (nextBond: PetBond) => {
      setBondsByPair((prev) => {
        const next = { ...prev, [nextBond.pairKey]: nextBond };
        try {
          window.localStorage.setItem(bondsStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [bondsStorageKey]
  );

  const applyExternalBondUpdates = useCallback(
    (updates: PetBond[]) => {
      if (updates.length === 0) return;
      setBondsByPair((prev) => {
        const next = { ...prev };
        for (const b of updates) {
          next[b.pairKey] = b;
        }
        try {
          window.localStorage.setItem(bondsStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [bondsStorageKey]
  );

  const addDramaEvent = useCallback(
    (event: Omit<PetDramaEvent, "id" | "createdAt">) => {
      const entry: PetDramaEvent = {
        id: `dr-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        headline: event.headline,
        tone: event.tone,
        createdAt: new Date().toISOString(),
      };
      setDramaLog((prev) => {
        const next = [entry, ...prev].slice(0, 10);
        try {
          window.localStorage.setItem(dramaStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [dramaStorageKey]
  );

  const bonds = useMemo(() => {
    const petIdSet = new Set(pets.map((p) => p.id));
    return Object.values(bondsByPair)
      .filter((b) => petIdSet.has(b.petAId) && petIdSet.has(b.petBId))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [bondsByPair, pets]);

  const triggerGather = useCallback(() => {
    setGatherNonce((n) => n + 1);
  }, []);

  const triggerStirDrama = useCallback(() => {
    setDramaNonce((n) => n + 1);
  }, []);

  const requestOpenPetMenu = useCallback(() => {
    setOpenMenuNonce((n) => n + 1);
  }, []);

  const triggerReplayTour = useCallback(() => {
    setReplayTourNonce((n) => n + 1);
  }, []);

  const value = useMemo<PetContextValue>(
    () => ({
      pets,
      guestRandomPet,
      petsEnabled,
      bonds,
      dramaLog,
      saving,
      gatherNonce,
      dramaNonce,
      tourActive,
      openMenuNonce,
      replayTourNonce,
      setPetsEnabled,
      addPet,
      togglePet,
      renamePet,
      updatePetColor,
      removePet,
      recordBondUpdate,
      applyExternalBondUpdates,
      addDramaEvent,
      triggerGather,
      triggerStirDrama,
      setTourActive,
      requestOpenPetMenu,
      triggerReplayTour,
    }),
    [
      pets,
      guestRandomPet,
      petsEnabled,
      bonds,
      dramaLog,
      saving,
      gatherNonce,
      dramaNonce,
      tourActive,
      openMenuNonce,
      replayTourNonce,
      setPetsEnabled,
      addPet,
      togglePet,
      renamePet,
      updatePetColor,
      removePet,
      recordBondUpdate,
      applyExternalBondUpdates,
      addDramaEvent,
      triggerGather,
      triggerStirDrama,
      requestOpenPetMenu,
      triggerReplayTour,
    ]
  );

  return <PetContext.Provider value={value}>{children}</PetContext.Provider>;
}

export function usePets() {
  return useContext(PetContext);
}
