import { createLucideIcon } from "lucide-react";

/** The parrot in the style of the other icons. The solid beak is what tells it from any bird. */
export const ParrotIcon = createLucideIcon("parrot", [
  ["path", { d: "M13 5h-1a8 8 0 0 0-8 8v8h12c0-4-3-4.5-3-8", key: "head" }],
  [
    "path",
    { d: "M13 5c5 0 8 2.7 8 6.7 0 2.4-1 4.3-2.7 5.3 0-2.7-1.8-4-5.3-4z", fill: "currentColor", key: "beak" },
  ],
  ["path", { d: "M9 5.6C8.6 3.9 7.4 2.6 5.7 2", key: "crest" }],
  ["path", { d: "M5.5 8.4C4.7 7.1 3.5 6.3 2 6", key: "crest-low" }],
  ["path", { d: "M9 10.5h.01", key: "eye" }],
]);
