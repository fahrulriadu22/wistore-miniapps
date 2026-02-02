import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CheckCircle, XCircle, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertType = "success" | "error" | "warning" | "info";

interface AlertPopupProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: AlertType;
}

const icons = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const iconBgColors = {
  success: "bg-green-500/20",
  error: "bg-destructive/20",
  warning: "bg-yellow-500/20",
  info: "bg-primary/20",
};

const iconColors = {
  success: "text-green-500",
  error: "text-destructive",
  warning: "text-yellow-500",
  info: "text-primary",
};

export function AlertPopup({ open, onClose, title, message, type = "info" }: AlertPopupProps) {
  const Icon = icons[type];

  return (
    <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <AlertDialogContent className="glass-strong max-w-sm rounded-2xl border-border/50 animate-scale-in p-4 sm:p-6">
        <AlertDialogHeader className="text-center space-y-3 sm:space-y-4">
          <div className={cn(
            "w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mx-auto",
            iconBgColors[type]
          )}>
            <Icon className={cn("w-7 h-7 sm:w-8 sm:h-8", iconColors[type])} />
          </div>
          <div className="space-y-1.5 sm:space-y-2">
            <AlertDialogTitle className="text-lg sm:text-xl font-bold text-foreground">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-xs sm:text-sm px-2">
              {message}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-3 sm:mt-4">
          <AlertDialogAction
            onClick={onClose}
            className="w-full bg-gradient-primary hover:opacity-90 rounded-xl py-2.5 sm:py-3 font-semibold text-sm sm:text-base"
          >
            Mengerti
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
