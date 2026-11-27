/** Shared behavior for Home, About, and Projects. */
for (const year of document.querySelectorAll("[data-current-year]")) {
    year.textContent = String(new Date().getFullYear());
}

const fullscreenButton = document.querySelector("[data-fullscreen]");

if (fullscreenButton) {
    const fullscreenStatus = document.querySelector("[data-fullscreen-status]");

    if (document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function") {
        fullscreenButton.disabled = false;

        function syncFullscreenState() {
            const active = Boolean(document.fullscreenElement);
            fullscreenButton.textContent = active ? "Exit fullscreen" : "Fullscreen";
            fullscreenButton.toggleAttribute("data-fullscreen-active", active);
            fullscreenButton.setAttribute("aria-pressed", String(active));
            fullscreenStatus.textContent = "";
        }

        function showFullscreenError() {
            fullscreenStatus.textContent = "Fullscreen couldn’t be changed. Try again.";
        }

        document.addEventListener("fullscreenchange", () => {
            syncFullscreenState();
            if (document.activeElement === fullscreenButton) {
                document.querySelector(".rooftop-game:not([hidden]) canvas")?.focus({ preventScroll: true });
            }
        });
        document.addEventListener("fullscreenerror", showFullscreenError);
        syncFullscreenState();

        fullscreenButton.addEventListener("click", async () => {
            fullscreenStatus.textContent = "";

            try {
                if (document.fullscreenElement) {
                    await document.exitFullscreen();
                } else {
                    await document.documentElement.requestFullscreen();
                }
            } catch {
                showFullscreenError();
            }
        });
    } else {
        fullscreenButton.title = "Fullscreen is unavailable in this browser. The game still uses the full page.";
    }
}

document.querySelector("[data-print-cv]")?.addEventListener("click", () => {
    window.print();
});
