import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type TextWeightLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const TEXT_WEIGHT_ORDER: TextWeightLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const TEXT_WEIGHT_META: Record<
  TextWeightLevel,
  { am: string; en: string; shortAm: string; shortEn: string }
> = {
  1: { am: '1/10 — መደበኛ (ቀጭን)', en: '1/10 — Normal', shortAm: '1/10', shortEn: '1/10' },
  2: { am: '2/10 — መጠነኛ', en: '2/10 — Light Medium', shortAm: '2/10', shortEn: '2/10' },
  3: { am: '3/10 — መካከለኛ', en: '3/10 — Medium', shortAm: '3/10', shortEn: '3/10' },
  4: { am: '4/10 — ደማቅ', en: '4/10 — Semi Bold', shortAm: '4/10', shortEn: '4/10' },
  5: { am: '5/10 — ወፍራም', en: '5/10 — Bold', shortAm: '5/10', shortEn: '5/10' },
  6: { am: '6/10 — ወፈር ያለ', en: '6/10 — Stronger Bold', shortAm: '6/10', shortEn: '6/10' },
  7: { am: '7/10 — በጣም ወፍራም (ነባሪ)', en: '7/10 — Extra Bold (Default)', shortAm: '7/10', shortEn: '7/10' },
  8: { am: '8/10 — እጅግ ወፍራም', en: '8/10 — Heavy', shortAm: '8/10', shortEn: '8/10' },
  9: { am: '9/10 — ከፍተኛ ውፍረት', en: '9/10 — Ultra Heavy', shortAm: '9/10', shortEn: '9/10' },
  10: { am: '10/10 — ከፍተኛው ውፍረት', en: '10/10 — Maximum Bold', shortAm: '10/10', shortEn: '10/10' }
};

const STORAGE_KEY = 'bk_ui_text_weight';
const DEFAULT_WEIGHT: TextWeightLevel = 7;

function parseStoredWeight(raw: string | null): TextWeightLevel {
  if (!raw) return DEFAULT_WEIGHT;
  if (raw === 'normal') return 1;
  if (raw === 'medium') return 3;
  if (raw === 'bold') return 7;
  if (raw === 'heavy') return 9;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 10) {
    return num as TextWeightLevel;
  }
  return DEFAULT_WEIGHT;
}

interface TextWeightContextValue {
  textWeight: TextWeightLevel;
  setTextWeight: (level: TextWeightLevel) => void;
  increaseWeight: () => void;
  decreaseWeight: () => void;
  canIncrease: boolean;
  canDecrease: boolean;
}

const TextWeightContext = createContext<TextWeightContextValue>({
  textWeight: DEFAULT_WEIGHT,
  setTextWeight: () => {},
  increaseWeight: () => {},
  decreaseWeight: () => {},
  canIncrease: true,
  canDecrease: true
});

export const TextWeightProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [textWeight, setTextWeightState] = useState<TextWeightLevel>(() => {
    try {
      return parseStoredWeight(localStorage.getItem(STORAGE_KEY));
    } catch {
      return DEFAULT_WEIGHT;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(textWeight));
    } catch {
      // ignore storage failure
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-text-weight', String(textWeight));
    }
  }, [textWeight]);

  const setTextWeight = useCallback((level: TextWeightLevel) => {
    setTextWeightState(level);
  }, []);

  const canDecrease = textWeight > 1;
  const canIncrease = textWeight < 10;

  const decreaseWeight = useCallback(() => {
    setTextWeightState((prev) => (prev > 1 ? ((prev - 1) as TextWeightLevel) : prev));
  }, []);

  const increaseWeight = useCallback(() => {
    setTextWeightState((prev) => (prev < 10 ? ((prev + 1) as TextWeightLevel) : prev));
  }, []);

  return (
    <TextWeightContext.Provider
      value={{
        textWeight,
        setTextWeight,
        increaseWeight,
        decreaseWeight,
        canIncrease,
        canDecrease
      }}
    >
      {children}
    </TextWeightContext.Provider>
  );
};

export const useTextWeight = () => useContext(TextWeightContext);
