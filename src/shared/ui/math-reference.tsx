import { createContext, useContext, useState, type ReactNode } from 'react';

const MathReferenceContext = createContext<{
  active: string | null;
  setActive: (value: string | null) => void;
}>({ active: null, setActive: () => undefined });

export function MathReferenceProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  return (
    <MathReferenceContext value={{ active, setActive }}>
      {children}
    </MathReferenceContext>
  );
}

export function useMathReference() {
  return useContext(MathReferenceContext);
}

export function MathReference({
  name,
  highlighted,
}: {
  name: string;
  highlighted: boolean;
}) {
  const { active, setActive } = useMathReference();
  const selected = highlighted || active === name;
  return (
    <span
      className="ref"
      data-ref={name}
      data-highlighted={selected}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onMouseEnter={() => {
        setActive(name);
      }}
      onMouseLeave={() => {
        setActive(null);
      }}
      onFocus={() => {
        setActive(name);
      }}
      onBlur={() => {
        setActive(null);
      }}
      onClick={() => {
        setActive(name);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setActive(name);
        }
      }}
    >
      {name}
    </span>
  );
}
