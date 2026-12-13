"use client";

import React, { useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Flame, PawPrint, Plus, Sparkles, X } from "lucide-react";
import type { PetSpecies } from "@/lib/types";
import { usePets } from "./pet-context";
import {
  getPetColorName,
  PET_COLOR_OPTIONS,
  PET_SPECIES_META,
  PetSprite,
} from "./pet-sprite";
import { cn } from "@/lib/utils";

const SPECIES_LIST: PetSpecies[] = ["cat", "bunny", "fox", "puppy", "bird"];

export function PetMenuPopover() {
  const {
    pets,
    petsEnabled,
    saving,
    openMenuNonce,
    setPetsEnabled,
    addPet,
    togglePet,
    updatePetColor,
    removePet,
    triggerGather,
    triggerStirDrama,
  } = usePets();
  const [open, setOpen] = useState(false);
  const [species, setSpecies] = useState<PetSpecies>("cat");
  const [nameInput, setNameInput] = useState("");
  const [color, setColor] = useState<string>(PET_COLOR_OPTIONS[0].hex);
  const [editingColorPetId, setEditingColorPetId] = useState<string | null>(
    null
  );
  const [recentColorPetId, setRecentColorPetId] = useState<string | null>(null);
  const [previewPulse, setPreviewPulse] = useState(false);

  const recentTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (openMenuNonce === 0) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [openMenuNonce]);

  useEffect(() => {
    return () => {
      if (recentTimerRef.current) window.clearTimeout(recentTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const activeCount = petsEnabled ? pets.filter((p) => p.enabled).length : 0;

  function triggerPreviewReaction() {
    setPreviewPulse(true);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => {
      setPreviewPulse(false);
    }, 800);
  }

  async function handleChangeExistingColor(petId: string, hex: string) {
    setRecentColorPetId(petId);
    if (recentTimerRef.current) window.clearTimeout(recentTimerRef.current);
    recentTimerRef.current = window.setTimeout(() => {
      setRecentColorPetId(null);
    }, 1100);
    await updatePetColor(petId, hex);
  }

  async function handleAdopt(e: React.FormEvent) {
    e.preventDefault();
    if (pets.length >= 6) return;
    await addPet({
      species,
      name: nameInput.trim() || undefined,
      color,
    });
    setNameInput("");
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="roaming pets"
          title="roaming pets"
          data-tour="nav-pets"
          className="relative p-1.5 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] transition-colors cursor-pointer"
        >
          <PawPrint className="w-4 h-4" />
          {activeCount > 0 && (
            <span
              aria-hidden
              className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--tc-accent)]"
            />
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-80 max-h-[calc(100vh-84px)] overflow-y-auto rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] p-4 tc-lower space-y-3"
        >
          <div className="flex items-center justify-between pb-2.5 hairline-b">
            <div>
              <p className="text-sm font-medium text-[var(--tc-ink)]">
                little companions
              </p>
              <p className="text-[11px] text-[var(--tc-muted)]">
                roaming, hanging & jumping across text
              </p>
            </div>
            <button
              type="button"
              onClick={() => void setPetsEnabled(!petsEnabled)}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer",
                petsEnabled
                  ? "border-[var(--tc-ink)] bg-[var(--tc-surface)] text-[var(--tc-ink)]"
                  : "border-[var(--tc-hairline-strong)] text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
              )}
            >
              {petsEnabled ? "on" : "off"}
            </button>
          </div>

          {/* Active pet roster */}
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {pets.length === 0 ? (
              <p className="text-xs text-[var(--tc-muted)] py-2 text-center">
                no companions yet — adopt a tiny friend below.
              </p>
            ) : (
              pets.map((p) => {
                const isEditingColor = editingColorPetId === p.id;
                const isRecentlyUpdated = recentColorPetId === p.id;
                return (
                  <div
                    key={p.id}
                    className="rounded-lg hover:bg-[var(--tc-surface)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 py-1.5 px-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <PetSprite
                          species={p.species}
                          pose={
                            isRecentlyUpdated
                              ? "happy"
                              : p.enabled && petsEnabled
                              ? "happy"
                              : "sleeping"
                          }
                          color={p.color}
                          emotion={isRecentlyUpdated ? "♥" : null}
                          size={28}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-[var(--tc-ink)] truncate">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-[var(--tc-muted)]">
                              {p.species}
                            </span>
                          </div>
                          <p className="text-[10px] text-[var(--tc-slate)] leading-tight">
                            {isRecentlyUpdated
                              ? `coat · ${getPetColorName(p.color)} updated`
                              : `coat · ${getPetColorName(p.color)}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          title="change color"
                          aria-label={`change color for ${p.name}`}
                          onClick={() =>
                            setEditingColorPetId(isEditingColor ? null : p.id)
                          }
                          className={cn(
                            "w-4 h-4 rounded-full border cursor-pointer transition-transform",
                            isEditingColor
                              ? "border-[var(--tc-ink)] scale-110"
                              : "border-[var(--tc-hairline-strong)] hover:scale-105"
                          )}
                          style={{ backgroundColor: p.color }}
                        />
                        <button
                          type="button"
                          onClick={() => void togglePet(p.id)}
                          className={cn(
                            "text-[11px] px-2 py-0.5 rounded-full border cursor-pointer transition-colors",
                            p.enabled
                              ? "border-[var(--tc-hairline-strong)] text-[var(--tc-ink)]"
                              : "border-transparent text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                          )}
                        >
                          {p.enabled ? "awake" : "napping"}
                        </button>
                        <button
                          type="button"
                          aria-label={`remove ${p.name}`}
                          onClick={() => void removePet(p.id)}
                          className="p-0.5 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isEditingColor && (
                      <div className="px-2 pb-2 pt-1 border-t border-[var(--tc-hairline)] space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] text-[var(--tc-muted)]">
                          <span>coat color · {getPetColorName(p.color)}</span>
                          <span>
                            {saving
                              ? "changing..."
                              : isRecentlyUpdated
                              ? "updated"
                              : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {PET_COLOR_OPTIONS.map((swatch) => (
                            <button
                              key={swatch.hex}
                              type="button"
                              title={swatch.name}
                              aria-label={`set ${p.name} coat color to ${swatch.name}`}
                              onClick={() =>
                                void handleChangeExistingColor(p.id, swatch.hex)
                              }
                              className={cn(
                                "w-5 h-5 rounded-full cursor-pointer border transition-transform",
                                p.color.toLowerCase() ===
                                  swatch.hex.toLowerCase()
                                  ? "border-[var(--tc-ink)] scale-110"
                                  : "border-transparent opacity-80 hover:opacity-100"
                              )}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {petsEnabled && activeCount > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerGather();
                  setOpen(false);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full border border-[var(--tc-hairline-strong)] text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:border-[var(--tc-ink)] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                drop pets
              </button>
              {activeCount >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerStirDrama();
                    setOpen(false);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full border border-[var(--tc-hairline-strong)] text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] hover:border-[var(--tc-ink)] transition-colors cursor-pointer"
                >
                  <Flame className="w-3 h-3" />
                  stir drama
                </button>
              )}
            </div>
          )}

          {/* Quick adopt form */}
          {pets.length < 6 ? (
            <form
              onSubmit={handleAdopt}
              className="pt-2.5 border-t border-[var(--tc-hairline)] space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--tc-muted)]">adopt a pet</span>
                <span className="text-[11px] text-[var(--tc-slate)]">
                  {pets.length}/6
                </span>
              </div>

              {/* Live preview strip */}
              <div className="flex items-center gap-3 rounded-lg bg-[var(--tc-surface)] border border-[var(--tc-hairline)] px-2.5 py-2">
                <PetSprite
                  species={species}
                  pose={previewPulse ? "happy" : "idle"}
                  color={color}
                  emotion={previewPulse ? "♥" : null}
                  size={42}
                />
                <div className="min-w-0">
                  <p className="text-xs text-[var(--tc-ink)] truncate">
                    {nameInput.trim() ||
                      PET_SPECIES_META[species].suggestedNames[0]}{" "}
                    · {species}
                  </p>
                  <p className="text-[11px] text-[var(--tc-muted)]">
                    coat color: {getPetColorName(color)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SPECIES_LIST.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setSpecies(sp);
                      triggerPreviewReaction();
                    }}
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] border transition-colors cursor-pointer",
                      species === sp
                        ? "border-[var(--tc-ink)] bg-[var(--tc-surface)] text-[var(--tc-ink)]"
                        : "border-[var(--tc-hairline-strong)] text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                    )}
                  >
                    <PetSprite
                      species={sp}
                      pose={species === sp ? "happy" : "idle"}
                      color={color}
                      size={16}
                    />
                    {PET_SPECIES_META[sp].label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] text-[var(--tc-muted)]">
                  coat color
                </span>
                <div className="flex items-center gap-1.5">
                  {PET_COLOR_OPTIONS.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      aria-label={`choose coat color ${swatch.name}`}
                      onClick={() => {
                        setColor(swatch.hex);
                        triggerPreviewReaction();
                      }}
                      className={cn(
                        "w-5 h-5 rounded-full cursor-pointer border transition-transform",
                        color.toLowerCase() === swatch.hex.toLowerCase()
                          ? "border-[var(--tc-ink)] scale-110"
                          : "border-transparent opacity-80 hover:opacity-100"
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={`name (e.g. ${PET_SPECIES_META[species].suggestedNames[0]})`}
                  maxLength={24}
                  className="flex-1 min-w-0 bg-transparent border-b border-[var(--tc-hairline-strong)] focus:border-[var(--tc-ink)] focus:outline-none py-1 text-xs text-[var(--tc-ink)] placeholder:text-[var(--tc-muted)]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] text-xs cursor-pointer hover:opacity-90 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  add
                </button>
              </div>
            </form>
          ) : (
            <p className="text-[11px] text-[var(--tc-muted)] pt-2 border-t border-[var(--tc-hairline)]">
              maximum of 6 tiny companions active at once.
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
