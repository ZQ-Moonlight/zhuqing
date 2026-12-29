import { withBase } from "./paths";

// /media/ responses are immutable for one year. The first previews primed
// some unversioned cover URLs with the host's index.html fallback.
const revision = "bc9365f";
const source = (folder: string, file: string) =>
    withBase(`/media/portfolio/${folder}/${file}?v=${revision}`);
export const dcpMedia = (file: string) => source("festival-dcp", file);
export const visageMedia = (file: string) => source("visage-gallery", file);
