import { useEffect, useMemo, useState } from "react";
import { decryptJson } from "./crypto";
import type { EncounterRecord } from "./db";
import type { EncounterPhiPayload } from "./philhealth-validator";

export function useDecryptedEncounters(
  encounters: EncounterRecord[] | undefined,
  vaultPassphrase: string | null
): Record<string, EncounterPhiPayload> {
  const [decryptedState, setDecryptedState] = useState<{
    passphrase: string;
    map: Record<string, EncounterPhiPayload>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    if (!vaultPassphrase || !encounters || encounters.length === 0) {
      return;
    }

    const decodeAll = async () => {
      const entries = await Promise.all(
        encounters.map(async (rec) => {
          try {
            const phi = await decryptJson<EncounterPhiPayload>(
              rec.encryptedPhi,
              vaultPassphrase
            );
            return [rec.id, phi] as const;
          } catch {
            return null;
          }
        })
      );
      if (!active) return;
      const nextMap: Record<string, EncounterPhiPayload> = {};
      for (const item of entries) {
        if (item) nextMap[item[0]] = item[1];
      }
      setDecryptedState({ passphrase: vaultPassphrase, map: nextMap });
    };

    void decodeAll();
    return () => {
      active = false;
    };
  }, [encounters, vaultPassphrase]);

  return useMemo(() => {
    if (
      !vaultPassphrase ||
      !decryptedState ||
      decryptedState.passphrase !== vaultPassphrase
    ) {
      return {};
    }
    return decryptedState.map;
  }, [vaultPassphrase, decryptedState]);
}
