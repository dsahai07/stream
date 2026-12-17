"use client";
import { ErrorState } from "@/components/cards";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorState
      message="The page could not load. Your saved library remains on this device."
      retry={reset}
    />
  );
}
