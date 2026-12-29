import { Toaster as Sonner, type ToasterProps } from "sonner"
import { usePreferences } from "@/stores/preferences"

/** Only places the toasts; parrot-toast.tsx draws them, and the parrot stands out at the top. */
export function Toaster(props: ToasterProps) {
  const theme = usePreferences((s) => s.theme)
  return <Sonner theme={theme} gap={18} mobileOffset={{ top: 30, left: 16, right: 16, bottom: 16 }} toastOptions={{ className: "w-full" }} {...props} />
}
