import type { MetadataRoute } from "next";
import { clinic } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${clinic.name} waiting time`,
    short_name: "Waiting time",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f7fb",
    theme_color: "#0b5cad",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
