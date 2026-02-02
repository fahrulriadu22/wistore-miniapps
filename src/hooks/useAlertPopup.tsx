import { useState, useCallback, ReactNode, createContext, useContext } from "react";
import { AlertPopup } from "@/components/AlertPopup";

type AlertType = "success" | "error" | "warning" | "info";

interface AlertState {
  open: boolean;
  title: string;
  message: string;
  type: AlertType;
}

interface AlertContextValue {
  showAlert: (title: string, message: string, type?: AlertType) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
}

const AlertContext = createContext<AlertContextValue | null>(null);

export function AlertProvider({ children }: { children: ReactNode }) {
  const [alert, setAlert] = useState<AlertState>({
    open: false,
    title: "",
    message: "",
    type: "info",
  });

  const showAlert = useCallback((title: string, message: string, type: AlertType = "info") => {
    setAlert({ open: true, title, message, type });
  }, []);

  const showSuccess = useCallback((title: string, message: string) => {
    showAlert(title, message, "success");
  }, [showAlert]);

  const showError = useCallback((title: string, message: string) => {
    showAlert(title, message, "error");
  }, [showAlert]);

  const showWarning = useCallback((title: string, message: string) => {
    showAlert(title, message, "warning");
  }, [showAlert]);

  const showInfo = useCallback((title: string, message: string) => {
    showAlert(title, message, "info");
  }, [showAlert]);

  const handleClose = useCallback(() => {
    setAlert((prev) => ({ ...prev, open: false }));
  }, []);

  return (
    <AlertContext.Provider value={{ showAlert, showSuccess, showError, showWarning, showInfo }}>
      {children}
      <AlertPopup
        open={alert.open}
        onClose={handleClose}
        title={alert.title}
        message={alert.message}
        type={alert.type}
      />
    </AlertContext.Provider>
  );
}

// Create a no-op fallback to prevent crashes during HMR
const noopContext: AlertContextValue = {
  showAlert: () => {},
  showSuccess: () => {},
  showError: () => {},
  showWarning: () => {},
  showInfo: () => {},
};

export function useAlertPopup() {
  const context = useContext(AlertContext);
  if (!context) {
    // Return no-op functions instead of throwing during HMR
    console.warn("useAlertPopup used outside AlertProvider - using no-op fallback");
    return noopContext;
  }
  return context;
}
