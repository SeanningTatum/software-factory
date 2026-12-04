import { createContext, useContext } from "react";

type ConsentState = { readonly granted: boolean; readonly reopen: () => void };

export const ConsentContext = createContext<ConsentState>({
  granted: false,
  reopen: () => undefined,
});

export const useConsent = () => useContext(ConsentContext);
