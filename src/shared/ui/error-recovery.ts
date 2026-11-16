import { createContext, type ReactNode } from 'react';

export const ErrorRecoveryContext = createContext<
  (error: unknown) => ReactNode
>(() => null);
