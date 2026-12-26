import { Nunito } from "next/font/google";

// Apple devices use their own rounded system font (first in the list in globals.css) and never
// download this; everyone else gets Nunito, which is close to it. Hence no preload.
export const rounded = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap", preload: false });
