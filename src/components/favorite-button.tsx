import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCollection } from "@/stores/collection";

export function FavoriteButton({ track, className }: { track: Track; className?: string }) {
  const favorite = useCollection((s) => s.favorites.some((f) => f.id === track.id));
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={favorite}
      aria-label={`Favoritar ${track.title}`}
      onClick={() => useCollection.getState().toggleFavorite(track)}
      className={cn("compact:size-12 compact:[&_svg]:size-6", favorite ? "text-primary hover:text-primary" : className)}
    >
      <Heart className={cn(favorite && "fill-current")} />
    </Button>
  );
}
