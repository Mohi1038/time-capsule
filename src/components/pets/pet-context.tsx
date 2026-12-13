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
import { PET_ACCENT_SWATCHES, PET_SPECIES_META } from "./pet-sprite";

const LOCAL_PETS_PREFIX = "tc-pets-v1:";
const LOCAL_ENABLED_PREFIX = "tc-pets-enabled-v1:";
const LOCAL_BONDS_PREFIX = "tc-pet-bonds-v1:";
const LOCAL_DRAMA_PREFIX = "tc-pet-drama-v1:";

interface PetContextValue {
  pets: PetCompanion[];
  petsEnabled: boolean;
  bonds: PetBond[];
  dramaLog: PetDramaEvent[];
  saving: boolean;
  gatherNonce: number;
  dramaNonce: number;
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
}

const PetContext = createContext<PetContextValue>({
  pets: DEFAULT_PETS,
  petsEnabled: true,
  bonds: [],
  dramaLog: [],
  saving: false,
  gatherNonce: 0,
  dramaNonce: 0,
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
});

export function PetProvider({ children }: { children: React.ReactNode }) {
  const { user, refresh } = useAuth();
  const [guestPets, setGuestPets] = useState<PetCompanion[]>(DEFAULT_PETS);
  const [guestEnabled, setGuestEnabled] = useState<boolean>(true);
  const [optimisticPets, setOptimisticPets] = useState<PetCompanion[] | null>(
    null
  );
  const [optimisticEnabled, setOptimisticEnabled] = useState<boolean | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [gatherNonce, setGatherNonce] = useState(0);
  const [dramaNonce, setDramaNonce] = useState(0);
  const [bondsByPair, setBondsByPair] = useState<Record<string, PetBond>>({});
  const [dramaLog, setDramaLog] = useState<PetDramaEvent[]>([]);
  const saveTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);

  const storageScope = user?.id ?? "guest";
  const petsStorageKey = `${LOCAL_PETS_PREFIX}${storageScope}`;
  const enabledStorageKey = `${LOCAL_ENABLED_PREFIX}${storageScope}`;
  const bondsStorageKey = `${LOCAL_BONDS_PREFIX}${storageScope}`;
  const dramaStorageKey = `${LOCAL_DRAMA_PREFIX}${storageScope}`;

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const storedPets = window.localStorage.getItem(petsStorageKey);
        const storedEnabled = window.localStorage.getItem(enabledStorageKey);
        const storedBonds = window.localStorage.getItem(bondsStorageKey);
        const storedDrama = window.localStorage.getItem(dramaStorageKey);

        if (storedPets) {
          const parsed = JSON.parse(storedPets) as PetCompanion[];
          setGuestPets(Array.isArray(parsed) ? parsed : DEFAULT_PETS);
        } else {
          setGuestPets(DEFAULT_PETS);
        }
        setGuestEnabled(storedEnabled !== null ? storedEnabled === "true" : true);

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
  }, [petsStorageKey, enabledStorageKey, bondsStorageKey, dramaStorageKey]);

  const pets = optimisticPets ?? user?.pets ?? guestPets;
  const petsEnabled = optimisticEnabled ?? user?.petsEnabled ?? guestEnabled;

  const persist = useCallback(
    async (nextPets: PetCompanion[], nextEnabled: boolean) => {
      try {
        window.localStorage.setItem(petsStorageKey, JSON.stringify(nextPets));
        window.localStorage.setItem(enabledStorageKey, String(nextEnabled));
      } catch {
        // Ignore storage errors
      }

      if (!user) {
        setGuestPets(nextPets);
        setGuestEnabled(nextEnabled);
        return;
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
    [user, refresh, petsStorageKey, enabledStorageKey]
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
        PET_ACCENT_SWATCHES[pets.length % PET_ACCENT_SWATCHES.length];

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

  const value = useMemo<PetContextValue>(
    () => ({
      pets,
      petsEnabled,
      bonds,
      dramaLog,
      saving,
      gatherNonce,
      dramaNonce,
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
    }),
    [
      pets,
      petsEnabled,
      bonds,
      dramaLog,
      saving,
      gatherNonce,
      dramaNonce,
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
    ]
  );

  return <PetContext.Provider value={value}>{children}</PetContext.Provider>;
}

export function usePets() {
  return useContext(PetContext);
}
