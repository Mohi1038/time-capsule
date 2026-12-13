"use client";

import React from "react";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "./theme-provider";
import { MascotProvider } from "@/components/mascot/mascot-context";
import { AuthProvider } from "./auth-provider";
import { PetProvider } from "@/components/pets/pet-context";
import { RoamingPetsStage } from "@/components/pets/roaming-pets-stage";
import { PetGuidedTour } from "@/components/onboarding/pet-guided-tour";
import type { InitialAuthState } from "@/lib/auth/server-auth";

export function AppProviders({
  children,
  initialAuth,
}: {
  children: React.ReactNode;
  initialAuth?: InitialAuthState;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider initialTheme={initialAuth?.user?.theme}>
        <AuthProvider initialAuth={initialAuth}>
          <PetProvider>
            <MascotProvider>{children}</MascotProvider>
            <RoamingPetsStage />
            <PetGuidedTour />
          </PetProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
