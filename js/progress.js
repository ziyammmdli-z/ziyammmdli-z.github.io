/** Store durable IDs and restore them as references to the current chapter data. */
const rooftopProgressKey = "baku-after-class.night-run.v1";
const rooftopCheckpointInset = 28;
const progressChapters = new Map(rooftopChapters.map(chapter => [chapter.id, chapter]));
const progressEntries = new Map(
    rooftopChapters.flatMap(chapter => chapter.collectibles.map(entry => [entry.id, entry])),
);
const rooftopProgress = readRooftopProgress();

function validateRooftopProgress(raw) {
    const data = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const unlockedIds = Array.isArray(data.unlockedEntryIds) ? data.unlockedEntryIds : [];
    const collectedEntries = new Set(unlockedIds.map(id => progressEntries.get(id)).filter(Boolean));
    const completedIds = Array.isArray(data.completedChapterIds) ? data.completedChapterIds : [];
    const completedChapters = new Set(completedIds.filter(id => {
        const chapter = progressChapters.get(id);
        return chapter && chapter.collectibles.every(entry => collectedEntries.has(entry));
    }));

    const checkpoints = new Map();
    for (const [id, chapter] of progressChapters) {
        const saved = data.checkpoints?.[id];
        const roof = Number.isInteger(saved?.roofIndex) ? chapter.rooftops[saved.roofIndex] : null;

        if (roof && Number.isFinite(saved.x)) {
            const [x, , width] = roof;
            if (saved.x >= x + rooftopCheckpointInset && saved.x <= x + width - rooftopCheckpointInset) {
                checkpoints.set(id, { roof, x: saved.x });
            }
        }
    }

    const savedChapter = progressChapters.get(data.chapterId);
    const started = data.started === true || Boolean(savedChapter || collectedEntries.size || checkpoints.size);
    const fallbackChapter = rooftopChapters.find(chapter => !completedChapters.has(chapter.id)) || rooftopChapters[0];

    return {
        started,
        chapterId: started ? (savedChapter || fallbackChapter).id : null,
        collectedEntries,
        completedChapters,
        checkpoints,
        bestReactionMs: Number.isSafeInteger(data.bestReactionMs) && data.bestReactionMs >= 0
            ? data.bestReactionMs
            : null,
    };
}

function readRooftopProgress() {
    try {
        return validateRooftopProgress(JSON.parse(window.localStorage.getItem(rooftopProgressKey)));
    } catch {
        return validateRooftopProgress(null);
    }
}

function writeRooftopProgress(progress) {
    const checkpoints = Object.fromEntries([...progress.checkpoints].map(([id, checkpoint]) => [
        id,
        { roofIndex: progressChapters.get(id).rooftops.indexOf(checkpoint.roof), x: checkpoint.x },
    ]));

    try {
        window.localStorage.setItem(rooftopProgressKey, JSON.stringify({
            started: progress.started,
            chapterId: progress.chapterId,
            unlockedEntryIds: [...progress.collectedEntries].map(entry => entry.id),
            completedChapterIds: [...progress.completedChapters],
            checkpoints,
            bestReactionMs: progress.bestReactionMs,
        }));
    } catch {
        // Keep the live run playable if storage is disabled or full.
    }
}

function saveRooftopProgress() {
    const savedBest = readRooftopProgress().bestReactionMs;
    if (savedBest !== null) {
        rooftopProgress.bestReactionMs = Math.min(rooftopProgress.bestReactionMs ?? savedBest, savedBest);
    }

    writeRooftopProgress(rooftopProgress);
}

function recordLightsOutReaction(reaction) {
    // A quick-play attempt can improve the record without replacing another tab's run.
    const saved = readRooftopProgress();
    const best = Math.min(reaction, rooftopProgress.bestReactionMs ?? reaction, saved.bestReactionMs ?? reaction);
    rooftopProgress.bestReactionMs = best;

    if (saved.bestReactionMs !== best) {
        saved.bestReactionMs = best;
        writeRooftopProgress(saved);
    }
}
