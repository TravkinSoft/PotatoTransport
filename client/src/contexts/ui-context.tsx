import { createContext, useContext, useState, useEffect } from "react";

interface UIContextType {
  dense: boolean;
  toggleDense: () => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [dense, setDense] = useState(() => {
    const saved = localStorage.getItem("ui-dense-mode");
    return saved ? JSON.parse(saved) : false;
  });

  const toggleDense = () => {
    setDense((prev: boolean) => {
      const newValue = !prev;
      localStorage.setItem("ui-dense-mode", JSON.stringify(newValue));
      return newValue;
    });
  };

  useEffect(() => {
    // Apply dense mode CSS custom properties
    if (dense) {
      document.documentElement.style.setProperty('--button-height', '36px');
      document.documentElement.style.setProperty('--font-size', '14px');
      document.documentElement.style.setProperty('--table-row-height', '42px');
      document.documentElement.style.setProperty('--card-padding', '12px');
    } else {
      document.documentElement.style.setProperty('--button-height', '40px');
      document.documentElement.style.setProperty('--font-size', '16px');
      document.documentElement.style.setProperty('--table-row-height', '56px');
      document.documentElement.style.setProperty('--card-padding', '16px');
    }
  }, [dense]);

  return (
    <UIContext.Provider value={{ dense, toggleDense }}>
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const context = useContext(UIContext);
  if (context === undefined) {
    throw new Error("useUI must be used within a UIProvider");
  }
  return context;
}