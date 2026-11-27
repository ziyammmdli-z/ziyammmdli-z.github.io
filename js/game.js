/** Run the active rooftop chapter and track collected CV entries. */
const cover = document.querySelector(".landing");
const runButton = cover.querySelector("[data-run-button]");
const chapterCards = Array.from(cover.querySelectorAll(".chapter-button"), button => {
    const chapter = rooftopChapters.find(item => item.id === button.dataset.gameEntry);
    const label = button.querySelector(".chapter-topic");
    return { button, chapter, label, topic: label.textContent };
});
const rooftopView = document.querySelector(".rooftop-game");
const canvas = document.getElementById("rooftop-canvas");
const renderer = createRooftopRenderer(canvas, loadRooftopArtwork());
const rooftopTitle = document.getElementById("rooftop-title");
const chapterNumber = document.querySelector("[data-chapter-number]");
const rooftopObjective = document.querySelector("[data-rooftop-objective]");
const rooftopRoute = document.querySelector("[data-rooftop-route]");
const routeEntries = document.querySelector("[data-route-entries]");
const chapterEntries = document.querySelector("[data-chapter-entries]");
const totalEntries = document.querySelectorAll("[data-total-entries]");
const maxEntries = rooftopChapters.reduce((total, chapter) => total + chapter.collectibles.length, 0);
const cvReveal = document.querySelector("[data-cv-reveal]");
const compactReveal = window.matchMedia("(max-height: 28rem) and (orientation: landscape)");
const cvRevealTitle = document.querySelector("[data-cv-reveal-title]");
const cvRevealDescription = document.querySelector("[data-cv-reveal-description]");
const cvAnnouncement = document.querySelector("[data-cv-announcement]");
const rooftopStatus = document.querySelector("[data-rooftop-status]");
const terminalAnnouncement = document.querySelector("[data-terminal-announcement]");
const terminalPrompts = {
    locked: "Collect all items to unlock",
    ready: "Press E to enter",
    completed: "Chapter complete",
};
const controls = document.querySelector(".rooftop-controls");
const controlButtons = Array.from(controls.querySelectorAll("[data-rooftop-control]"));
const rooftopDialog = document.querySelector(".rooftop-dialog");
const rooftopDialogTitle = document.getElementById("rooftop-dialog-title");
const rooftopDialogBody = document.querySelector("[data-rooftop-dialog-body]");
const rooftopDialogClose = document.querySelector("[data-rooftop-dialog-close]");

const chapterSegments = rooftopChapters.map(chapter => {
    const segment = document.createElement("li");
    const label = document.createElement("span");
    label.className = "rooftop-sr-only";
    segment.style.setProperty("--segment-color", chapter.color);
    segment.append(label);
    return { chapter, segment, label };
});
document.querySelector("[data-chapter-segments]").replaceChildren(...chapterSegments.map(item => item.segment));

const movement = {
    maxSpeed: 285,
    acceleration: 11,
    braking: 14,
    jumpSpeed: -545,
    gravity: 1430,
    coyoteTime: 0.105,
    jumpBuffer: 0.14,
    maxStep: 1 / 120,
    maxFrame: 0.12,
};

const keyActions = new Map([
    ["KeyA", "left"], ["ArrowLeft", "left"],
    ["KeyD", "right"], ["ArrowRight", "right"],
    ["Space", "jump"], ["KeyW", "jump"], ["ArrowUp", "jump"],
    ["KeyE", "use"],
]);

const heldKeys = new Map();
const heldPointers = new Map();
let player;
const collectedEntries = rooftopProgress.collectedEntries;
const completedChapters = rooftopProgress.completedChapters;
let activeChapter = null;
let activePlatforms = [];
let checkpoint;
let cvRevealTimer = 0;
let pickupBursts = [];
let bufferedJump = 0;
let lastFrame = null;
let frameRequest = 0;
let terminalHint = "";
let terminalHintUntil = 0;
let dialogCleanup;
let dialogReturnFocus;

function loadRooftopArtwork() {
    if (!cover.dataset.bakuArtwork) {
        return null;
    }

    const image = new Image();
    image.addEventListener("load", () => {
        cover.style.setProperty("--cover-art", "url(" + JSON.stringify(image.src) + ")");
    }, { once: true });
    image.src = cover.dataset.bakuArtwork;
    return image;
}

function resetRooftopPlayer() {
    player = {
        x: checkpoint.x,
        y: checkpoint.roof[1],
        vx: 0,
        vy: 0,
        grounded: true,
        coyote: movement.coyoteTime,
        facing: 1,
        stride: 0,
    };
    bufferedJump = 0;
}

function isActionHeld(action) {
    return [...heldKeys.values(), ...heldPointers.values()].includes(action);
}

function syncControlButtons() {
    for (const button of controlButtons) {
        button.toggleAttribute("data-held", isActionHeld(button.dataset.rooftopControl));
    }
}

function clearRooftopInput() {
    heldKeys.clear();
    heldPointers.clear();
    bufferedJump = 0;
    lastFrame = null;
    syncControlButtons();
}

function advanceRooftopPlayer(dt, direction) {
    if (bufferedJump > 0 && player.coyote > 0) {
        player.vy = movement.jumpSpeed;
        player.grounded = false;
        player.coyote = 0;
        bufferedJump = 0;
    }

    const smoothing = direction ? movement.acceleration : movement.braking;
    const targetSpeed = direction * movement.maxSpeed;
    player.vx += (targetSpeed - player.vx) * (1 - Math.exp(-smoothing * dt));
    player.x = Math.min(activeChapter.length - 9, Math.max(9, player.x + player.vx * dt));

    if (direction) {
        player.facing = direction;
    }

    const previousY = player.y;
    player.vy += movement.gravity * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    // Only the feet collide, and only when crossing a roof from above.
    if (player.vy >= 0) {
        let landingPlatform;
        for (const platform of activePlatforms) {
            const [x, y, width] = platform;
            const overlaps = player.x + 8 > x && player.x - 8 < x + width;
            if (overlaps && previousY <= y && player.y >= y && (!landingPlatform || y < landingPlatform[1])) {
                landingPlatform = platform;
            }
        }

        if (landingPlatform) {
            player.y = landingPlatform[1];
            player.vy = 0;
            player.grounded = true;
            player.stride += Math.abs(player.vx) * dt;

            if (landingPlatform !== checkpoint.roof && activeChapter.rooftops.includes(landingPlatform)) {
                const [roofX, , width] = landingPlatform;
                // Keep the respawn point away from either edge of the new roof.
                checkpoint = {
                    roof: landingPlatform,
                    x: Math.max(roofX + rooftopCheckpointInset, Math.min(player.x, roofX + width - rooftopCheckpointInset)),
                };
                rooftopProgress.checkpoints.set(activeChapter.id, checkpoint);
                saveRooftopProgress();
            }
        }
    }

    player.coyote = player.grounded ? movement.coyoteTime : Math.max(0, player.coyote - dt);
    bufferedJump = Math.max(0, bufferedJump - dt);

    if (player.y > 700) {
        resetRooftopPlayer();
    }

    collectNearbyEntries();
}

function collectNearbyEntries() {
    for (const entry of activeChapter.collectibles) {
        const overlaps = Math.abs(player.x - entry.x) <= 19
            && entry.y >= player.y - 56 && entry.y <= player.y + 10;

        if (overlaps && !collectedEntries.has(entry)) {
            collectedEntries.add(entry);
            saveRooftopProgress();
            terminalHintUntil = 0;
            const start = performance.now();
            pickupBursts.push({ x: entry.x, y: entry.y, color: activeChapter.color, start, end: start + 520 });
            updateEntryCounts();
            revealCvEntry(entry);
        }
    }
}

function countChapterEntries(chapter = activeChapter) {
    return chapter.collectibles.filter(entry => collectedEntries.has(entry)).length;
}

function updateLandingProgress() {
    if (completedChapters.size === rooftopChapters.length) {
        runButton.textContent = "Play again";
    } else {
        runButton.textContent = rooftopProgress.started ? "Continue the run" : "Start the run";
    }

    for (const { button, chapter, label, topic } of chapterCards) {
        const complete = completedChapters.has(chapter.id);
        const count = countChapterEntries(chapter);
        button.toggleAttribute("data-complete", complete);

        if (complete) {
            label.textContent = "Completed";
        } else {
            label.textContent = count ? count + " / " + chapter.collectibles.length + " CV entries" : topic;
        }
    }

    for (const counter of totalEntries) {
        counter.textContent = collectedEntries.size + " / " + maxEntries;
    }
}

function updateEntryCounts() {
    const entries = activeChapter.collectibles;
    const chapterTotal = countChapterEntries();
    chapterEntries.textContent = chapterTotal + " / " + entries.length + " CV entries";

    for (const [index, entry] of entries.entries()) {
        routeEntries.children[index].toggleAttribute("data-collected", collectedEntries.has(entry));
    }

    updateLandingProgress();
    updateChapterCompletion();
}

function updateChapterCompletion() {
    for (const { chapter, segment, label } of chapterSegments) {
        const complete = completedChapters.has(chapter.id);
        segment.toggleAttribute("data-complete", complete);
        if (chapter === activeChapter) {
            segment.setAttribute("aria-current", "step");
        } else {
            segment.removeAttribute("aria-current");
        }

        label.textContent = chapter.title + (complete ? ": complete" : ": incomplete");
    }

    if (completedChapters.has(activeChapter.id)) {
        rooftopObjective.textContent = "Chapter complete.";
    } else {
        rooftopObjective.textContent = countChapterEntries() === activeChapter.collectibles.length
            ? "Use the terminal."
            : "Collect all CV entries.";
    }
}

function setUpChapterRoute() {
    const number = rooftopChapters.indexOf(activeChapter) + 1;
    chapterNumber.textContent = "Chapter " + number + " / " + rooftopChapters.length;
    const markers = activeChapter.collectibles.map(entry => {
        const marker = document.createElement("span");
        marker.className = "rooftop-route-entry";
        marker.style.setProperty("--entry-position", entry.x / activeChapter.length * 100 + "%");
        return marker;
    });
    routeEntries.replaceChildren(...markers);
    updateRoutePosition();
}

function updateRoutePosition() {
    const position = player.x / activeChapter.length * 100;
    const markerPosition = position.toFixed(1) + "%";
    const progressValue = String(Math.round(position));

    if (rooftopRoute.style.getPropertyValue("--route-position") !== markerPosition) {
        rooftopRoute.style.setProperty("--route-position", markerPosition);
    }

    if (rooftopRoute.getAttribute("aria-valuenow") !== progressValue) {
        rooftopRoute.setAttribute("aria-valuenow", progressValue);
    }
}

function setCvDescription(target, entry) {
    if (entry.isEmail) {
        const email = document.createElement("a");
        email.href = "mailto:" + entry.description;
        email.textContent = entry.description;
        target.replaceChildren(email);
    } else {
        target.textContent = entry.description;
    }
}

function hideCvReveal() {
    window.clearTimeout(cvRevealTimer);
    cvReveal.hidden = true;
    cvReveal.removeAttribute("data-fading");
}

function revealCvEntry(entry) {
    window.clearTimeout(cvRevealTimer);
    cvRevealTitle.textContent = entry.title;
    cvRevealDescription.textContent = entry.description;
    cvReveal.removeAttribute("data-fading");
    cvReveal.hidden = false;
    cvAnnouncement.textContent = entry.title + ". " + entry.description;

    cvRevealTimer = window.setTimeout(() => {
        cvReveal.setAttribute("data-fading", "");
        cvRevealTimer = window.setTimeout(hideCvReveal, 260);
    }, 8000);
}

function disposeRooftopDialogActivity() {
    dialogCleanup?.();
    dialogCleanup = undefined;
}

function openRooftopDialog(title, content, dispose, focusOrigin = document.activeElement) {
    disposeRooftopDialogActivity();
    dialogCleanup = dispose;
    clearRooftopInput();
    rooftopDialogTitle.textContent = title;
    rooftopDialogBody.replaceChildren(content);

    if (!rooftopDialog.open) {
        dialogReturnFocus = focusOrigin;
        rooftopDialog.showModal();
    }

    rooftopDialogClose.focus({ preventScroll: true });
    rooftopDialogBody.scrollTop = 0;
}

function openRooftopActivity(activity, actions, focusOrigin) {
    const { content, dispose } = activity.create(actions);
    openRooftopDialog(activity.title, content, dispose, focusOrigin);
}

function openCvLog() {
    if (collectedEntries.size === 0) {
        const empty = document.createElement("p");
        empty.className = "cv-log-empty";
        empty.textContent = "No CV entries unlocked yet.";
        openRooftopDialog("CV log", empty);
        return;
    }

    const list = document.createElement("ul");
    list.className = "cv-log-list";
    list.setAttribute("role", "list");
    const entries = [...collectedEntries].reverse();

    for (const entry of entries) {
        const item = document.createElement("li");
        const title = document.createElement("h3");
        const description = document.createElement("p");
        title.textContent = entry.title;
        setCvDescription(description, entry);
        item.append(title, description);
        list.append(item);
    }

    openRooftopDialog("CV log", list);
}

function isTerminalNearby() {
    const [x, y] = activeChapter.terminal;
    return Math.abs(player.x - x) <= rooftopDoorway.width / 2 + rooftopDoorway.approach
        && Math.abs(player.y - y) <= rooftopDoorway.verticalReach;
}

function getTerminalState() {
    if (completedChapters.has(activeChapter.id)) {
        return "completed";
    }

    return countChapterEntries() === activeChapter.collectibles.length ? "ready" : "locked";
}

function drawRooftopFrame(now) {
    if (!activeChapter) {
        return;
    }

    const elapsed = lastFrame === null ? 0 : Math.min((now - lastFrame) / 1000, movement.maxFrame);
    lastFrame = now;

    if (elapsed > 0 && !rooftopDialog.open) {
        const direction = Number(isActionHeld("right")) - Number(isActionHeld("left"));
        const steps = Math.ceil(elapsed / movement.maxStep);

        for (let step = 0; step < steps; step++) {
            advanceRooftopPlayer(elapsed / steps, direction);
        }
    }

    const nearby = isTerminalNearby();
    const state = getTerminalState();
    const label = state !== "ready" || nearby ? terminalPrompts[state] : "";
    const announcement = !nearby ? "" : state === "ready"
        ? label + " or tap Use."
        : label + ".";
    const message = now < terminalHintUntil ? terminalHint : "";

    if (terminalAnnouncement.textContent !== announcement) {
        terminalAnnouncement.textContent = announcement;
    }

    if (rooftopStatus.textContent !== message) {
        rooftopStatus.textContent = message;
    }

    updateRoutePosition();

    if (pickupBursts.length > 0) {
        pickupBursts = pickupBursts.filter(burst => burst.end > now);
    }

    const playerScreenFraction = renderer.draw(activeChapter, player, collectedEntries, { nearby, state, label }, now, pickupBursts);
    if (!cvReveal.hidden && compactReveal.matches) {
        cvReveal.toggleAttribute("data-player-on-right", playerScreenFraction > 0.5);
    }
    frameRequest = requestAnimationFrame(drawRooftopFrame);
}

function showGameDialog(title, message, action) {
    const content = document.createElement("div");
    content.className = "rooftop-dialog-message";
    const description = document.createElement("p");
    description.textContent = message;
    content.append(description);

    if (action) {
        const button = document.createElement("button");
        button.className = "button";
        button.type = "button";
        button.textContent = action.label;
        button.addEventListener("click", action.run);
        content.append(button);
    }

    openRooftopDialog(title, content);
}

function showTerminalHint(message) {
    terminalHint = message;
    terminalHintUntil = performance.now() + 2800;
    rooftopStatus.textContent = message;
}

function createRewardLink(label, href) {
    const link = document.createElement("a");
    link.className = "button button--secondary";
    link.href = href;
    link.textContent = label;
    return link;
}

function startChapterFromReward(chapter) {
    if (getLinkedGameButton()) {
        const button = cover.querySelector('.chapter-button[data-game-entry="' + chapter.id + '"]');
        window.history.replaceState(null, "", "#" + button.id);
    }

    startRooftopRun(chapter);
}

function playAgain() {
    if (renderer) {
        collectedEntries.clear();
        completedChapters.clear();
        rooftopProgress.checkpoints.clear();
        activeChapter = null;
    }

    startChapterFromReward(rooftopChapters[0]);
}

function enterSavedRun() {
    if (completedChapters.size === rooftopChapters.length) {
        playAgain();
        return;
    }

    const chapter = rooftopChapters.find(item => item.id === rooftopProgress.chapterId) || rooftopChapters[0];
    startRooftopRun(chapter);
}

function showChapterReward(chapter, focusOrigin) {
    const reward = rooftopActivities[chapter.id].reward;
    const content = document.createElement("div");
    content.className = "rooftop-reward";
    const title = document.createElement("h3");
    title.textContent = reward.title;
    const description = document.createElement("p");
    description.textContent = reward.description;
    const actions = document.createElement("div");
    actions.className = "activity-actions";
    content.append(title, description, createRewardLink(reward.linkText, reward.href), actions);

    const afterCurrent = rooftopChapters.indexOf(chapter) + 1;
    const next = [...rooftopChapters.slice(afterCurrent), ...rooftopChapters.slice(0, afterCurrent)]
        .find(candidate => !completedChapters.has(candidate.id));

    if (next) {
        actions.append(createActivityButton("Next: " + next.title, () => startChapterFromReward(next)));
        openRooftopDialog("Chapter complete", content, undefined, focusOrigin);
        return;
    }

    const email = rooftopChapters.flatMap(item => item.collectibles).find(entry => entry.isEmail).description;
    actions.classList.add("run-completion-actions");
    actions.append(
        createRewardLink("Read the full CV", "./about.html"),
        createRewardLink("View all three projects", "./projects.html"),
        createRewardLink("Email Ziya", "mailto:" + email),
        createActivityButton("Play again", playAgain),
    );
    openRooftopDialog("All " + maxEntries + " CV entries unlocked", content, undefined, focusOrigin);
}

function completeChapter(chapter) {
    if (activeChapter !== chapter || countChapterEntries(chapter) !== chapter.collectibles.length) {
        return;
    }

    completedChapters.add(chapter.id);
    saveRooftopProgress();
    updateLandingProgress();
    updateChapterCompletion();
    showChapterReward(chapter);
}

function useTerminal(focusOrigin) {
    if (!isTerminalNearby()) {
        showTerminalHint("Move closer to the terminal.");
        return;
    }

    const chapter = activeChapter;
    const remaining = chapter.collectibles.length - countChapterEntries();

    if (remaining > 0) {
        const entries = remaining === 1 ? "CV entry" : "CV entries";
        showTerminalHint("Find " + remaining + " more " + entries + " to unlock the terminal.");
        return;
    }

    terminalHintUntil = 0;

    if (completedChapters.has(chapter.id)) {
        showChapterReward(chapter, focusOrigin);
        return;
    }

    openRooftopActivity(rooftopActivities[chapter.id], { onComplete: () => completeChapter(chapter) }, focusOrigin);
}

function runControlAction(action, focusOrigin = canvas) {
    if (action === "jump") {
        bufferedJump = movement.jumpBuffer;
    } else if (action === "use") {
        useTerminal(focusOrigin);
    }
}

function startRooftopRun(chapter) {
    if (activeChapter === chapter) {
        return;
    }

    if (!renderer) {
        showGameDialog(chapter.title, "Canvas is unavailable in this browser.");
        return;
    }

    if (rooftopDialog.open) {
        dialogReturnFocus = undefined;
        disposeRooftopDialogActivity();
        rooftopDialog.close();
    }

    cancelAnimationFrame(frameRequest);
    clearRooftopInput();
    hideCvReveal();
    cvAnnouncement.textContent = "";
    terminalAnnouncement.textContent = "";
    pickupBursts = [];
    terminalHintUntil = 0;
    rooftopStatus.textContent = "";
    activeChapter = chapter;
    activePlatforms = [...chapter.rooftops, ...chapter.ledges];
    checkpoint = rooftopProgress.checkpoints.get(chapter.id) || { roof: chapter.rooftops[0], x: 95 };
    resetRooftopPlayer();
    rooftopProgress.started = true;
    rooftopProgress.chapterId = chapter.id;
    saveRooftopProgress();

    rooftopTitle.textContent = chapter.title;
    rooftopView.style.setProperty("--chapter-accent", chapter.color);
    canvas.setAttribute("aria-label", chapter.title + " rooftop course");
    setUpChapterRoute();
    updateEntryCounts();
    cover.hidden = true;
    rooftopView.hidden = false;
    canvas.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    frameRequest = requestAnimationFrame(drawRooftopFrame);
}

function returnToCover() {
    const chapterButton = cover.querySelector('.chapter-button[data-game-entry="' + activeChapter.id + '"]');
    activeChapter = null;
    cancelAnimationFrame(frameRequest);
    clearRooftopInput();
    hideCvReveal();
    cvAnnouncement.textContent = "";
    terminalAnnouncement.textContent = "";
    pickupBursts = [];
    rooftopView.hidden = true;
    cover.hidden = false;

    if (getLinkedGameButton()) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }

    cover.querySelector(".chapter-picker").scrollIntoView({ block: "nearest" });
    chapterButton.focus({ preventScroll: true });
}

function openGameEntry(entryButton) {
    const chapter = rooftopChapters.find(item => item.id === entryButton.dataset.gameEntry);

    if (chapter) {
        startRooftopRun(chapter);
    } else if (entryButton.dataset.gameEntry === "lights-out") {
        openRooftopActivity(rooftopActivities.pit, {
            onEnterPitLane() {
                if (window.location.hash === "#lights-out") {
                    window.history.replaceState(null, "", "#pit-lane");
                }

                const pitLane = rooftopChapters.find(item => item.id === "pit");

                if (activeChapter === pitLane) {
                    disposeRooftopDialogActivity();
                    rooftopDialog.close();
                } else {
                    startRooftopRun(pitLane);
                }
            },
        });
    }
}

function getLinkedGameButton() {
    const button = document.getElementById(window.location.hash.slice(1));
    return button?.matches("button[data-game-entry]") ? button : null;
}

function openLinkedGameEntry() {
    const button = getLinkedGameButton();

    if (button) {
        button.focus({ preventScroll: true });
        openGameEntry(button);
    }
}

runButton.addEventListener("click", enterSavedRun);

cover.addEventListener("click", (event) => {
    const entryButton = event.target.closest("button[data-game-entry]");
    if (entryButton) {
        openGameEntry(entryButton);
    }
});

rooftopView.querySelector("[data-back-to-cover]").addEventListener("click", returnToCover);

window.addEventListener("keydown", (event) => {
    if (!activeChapter || rooftopDialog.open || event.ctrlKey || event.altKey || event.metaKey
        || event.target.closest(".site-header, .site-footer")) {
        return;
    }

    let action = keyActions.get(event.code);
    if (event.code === "Space" || event.code === "Enter") {
        const button = event.target.closest("button, a");
        if (button) {
            action = button.dataset.rooftopControl;
        }
    }

    if (action) {
        event.preventDefault();
        if (!event.repeat && !heldKeys.has(event.code)) {
            heldKeys.set(event.code, action);
            runControlAction(action, event.target.closest("[data-rooftop-control]") || canvas);
            syncControlButtons();
        }
    }
});

window.addEventListener("keyup", (event) => {
    if (heldKeys.delete(event.code)) {
        event.preventDefault();
        syncControlButtons();
    }
});

controls.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-rooftop-control]");

    if (!activeChapter || !button || event.button !== 0 || rooftopDialog.open) {
        return;
    }

    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    const action = button.dataset.rooftopControl;
    heldPointers.set(event.pointerId, action);
    runControlAction(action, button);
    syncControlButtons();
});

for (const eventType of ["pointerup", "pointercancel", "lostpointercapture"]) {
    controls.addEventListener(eventType, (event) => {
        if (heldPointers.delete(event.pointerId)) {
            syncControlButtons();
        }
    });
}

controls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-rooftop-control]");
    if (activeChapter && button && !rooftopDialog.open && event.detail === 0) {
        runControlAction(button.dataset.rooftopControl, button);
    }
});

for (const button of document.querySelectorAll("[data-open-cv-log]")) {
    button.addEventListener("click", openCvLog);
}

rooftopDialog.addEventListener("close", () => {
    if (rooftopDialog.open) {
        return;
    }

    disposeRooftopDialogActivity();
    const focusTarget = dialogReturnFocus;
    dialogReturnFocus = undefined;
    if (focusTarget?.isConnected && focusTarget.getClientRects().length > 0) {
        focusTarget.focus({ preventScroll: true });
    }
});

rooftopDialog.addEventListener("keydown", event => {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
    }
});

window.addEventListener("blur", clearRooftopInput);
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        clearRooftopInput();
    }
});
window.addEventListener("hashchange", openLinkedGameEntry);
updateLandingProgress();
openLinkedGameEntry();
