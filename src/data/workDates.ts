// Completion dates, independent of the dates videos or articles were uploaded.
// The two breakdowns and their Bilibili chapters share the same project keys.
const dates = {
    detroit: ["2025-01"],
    visage: ["2026-08"],
    puguang: ["2026-10"],
    blade: ["2024-08"],
    photobook: ["2023", "2025"],
    space: ["2025-11"],
    dcp: ["2025-10", "2025-11"],
    tongxin: ["2026-02"],
    ndisplay: ["2025-12"],
    evergreen: ["2025-08"],
    metahuman: ["2025-08"],
    brand: ["2025", "2026"],
    houdini: ["2026-02"],
    grading: ["2025-07"],
    stereo: ["2026-05"],
    dubois: ["2026-06"],
    dit: ["2026-02"],
};

export type WorkId = keyof typeof dates;
export const workDates: Record<WorkId, readonly string[]> = dates;
