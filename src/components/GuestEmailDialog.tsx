import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Mail, ArrowRight } from "lucide-react";
import { z } from "zod";

const emailSchema = z.string().trim().email("Format email tidak valid");

interface GuestEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (email: string) => void;
  loading?: boolean;
}

export function GuestEmailDialog({ open, onOpenChange, onConfirm, loading = false }: GuestEmailDialogProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      emailSchema.parse(email);
      onConfirm(email);
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.errors[0].message);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm p-4 sm:p-6 rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            Email Invoice
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
          <div className="space-y-1.5 sm:space-y-2">
            <Label className="text-xs sm:text-sm">Email Anda</Label>
            <Input
              type="email"
              placeholder="email@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }}
              disabled={loading}
              autoFocus
              className="h-10 sm:h-11"
            />
            {error && <p className="text-xs sm:text-sm text-destructive">{error}</p>}
          </div>

          <p className="text-[10px] sm:text-xs text-muted-foreground">
            Detail pembelian akan dikirim ke email ini.
          </p>

          <div className="flex gap-2 sm:gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading} className="flex-1 h-10">
              Batal
            </Button>
            <Button type="submit" disabled={loading || !email} className="flex-1 h-10 gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Lanjut <ArrowRight className="w-4 h-4" /></>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
