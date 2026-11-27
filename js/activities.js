/** Terminal activities define their own controls and call onComplete on a correct solution. */
const rooftopActivities = {
    logic: {
        title: "Power the AND gate",
        create: createAndGateActivity,
        reward: {
            title: "Education",
            description: "I began my BS in Computer Science at ADA University in 2025 and expect to graduate in 2030. Before ADA, I attended Təzə Alvadı Village Secondary School No. 1 in Masallı.",
            href: "./about.html#education",
            linkText: "See education on About",
        },
    },
    code: {
        title: "Build the sequence",
        create: createBlockSequenceActivity,
        reward: {
            title: "Training",
            description: "I completed Front-End Development at Div Academy and trained for three years at STEP IT Junior Academy, where I scored 12/12 on my final exams.",
            href: "./about.html#training",
            linkText: "See training on About",
        },
    },
    pit: {
        title: "Lights Out",
        create: createLightsOutActivity,
        reward: {
            title: "Formula 1",
            description: "I volunteered at a Formula 1 event. Outside class, I shoot and edit photos and videos.",
            href: "./about.html#formula-1",
            linkText: "See Formula 1 on About",
        },
    },
    robot: {
        title: "Follow the trail",
        create: createRobotRouteActivity,
        reward: {
            title: "Robotics and projects",
            description: "I wrote the code for Group 4’s LEGO Mindstorms EV3 robot and got it to follow the square track we used for our final demonstration.",
            href: "./projects.html#project-3-title",
            linkText: "See the robotics project",
        },
    },
};

function createActivityButton(label, onClick, secondary = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = secondary ? "button button--secondary" : "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

function createActivityFeedback() {
    const feedback = document.createElement("p");
    feedback.className = "activity-feedback";
    feedback.setAttribute("role", "status");
    return feedback;
}

function createAndGateActivity({ onComplete }) {
    const content = document.createElement("div");
    content.className = "terminal-activity";
    const instructions = document.createElement("p");
    instructions.textContent = "Toggle inputs A and B to turn on the LED, then test the circuit.";

    const controls = document.createElement("div");
    controls.className = "circuit-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Circuit inputs");

    const output = document.createElement("div");
    output.className = "circuit-output";
    output.setAttribute("role", "status");
    output.setAttribute("aria-atomic", "true");
    const lamp = document.createElement("span");
    lamp.className = "circuit-led";
    lamp.setAttribute("aria-hidden", "true");
    const outputText = document.createElement("span");
    output.append(lamp, outputText);

    const feedback = createActivityFeedback();
    const inputs = { A: false, B: false };

    const toggleButtons = Object.keys(inputs).map(label => {
        const toggle = createActivityButton("", () => {
            inputs[label] = !inputs[label];
            updateCircuit();
            feedback.textContent = "";
        }, true);
        toggle.setAttribute("aria-label", "Input " + label);
        return [label, toggle];
    });

    function updateCircuit() {
        for (const [label, button] of toggleButtons) {
            button.textContent = label + " = " + Number(inputs[label]);
            button.setAttribute("aria-pressed", String(inputs[label]));
        }

        const powered = inputs.A && inputs.B;
        output.toggleAttribute("data-powered", powered);
        outputText.textContent = "Output: " + Number(powered);
    }

    const test = createActivityButton("Test circuit", () => {
        if (inputs.A && inputs.B) {
            onComplete();
        } else {
            feedback.textContent = "An AND gate needs both inputs to be 1. Set A and B to 1, then test again.";
        }
    });
    controls.append(...toggleButtons.map(([, button]) => button));
    content.append(instructions, controls, output, test, feedback);
    updateCircuit();
    return { content };
}

function createBlockSequenceActivity({ onComplete }) {
    const content = document.createElement("div");
    content.className = "terminal-activity";
    const instructions = document.createElement("p");
    instructions.textContent = "Choose the blocks in the order that makes the sprite move only when A is pressed.";

    const available = document.createElement("div");
    available.className = "activity-blocks";
    available.setAttribute("role", "group");
    available.setAttribute("aria-label", "Available blocks");

    const sequenceTitle = document.createElement("h3");
    sequenceTitle.textContent = "Your sequence";
    const sequence = document.createElement("ol");
    sequence.className = "activity-sequence";
    sequence.setAttribute("aria-label", "Selected block sequence");
    sequence.setAttribute("aria-live", "polite");
    const empty = document.createElement("p");
    empty.className = "activity-sequence-empty";
    empty.textContent = "Choose a block to start the sequence.";

    const feedback = createActivityFeedback();
    const choices = [
        { id: "move", text: "Move the sprite one tile" },
        { id: "check", text: "Check whether A is pressed" },
        { id: "read", text: "Read controller input" },
    ];
    const solution = ["read", "check", "move"];
    const selected = [];

    const run = createActivityButton("Run blocks", () => {
        if (selected.length < solution.length) {
            feedback.textContent = "Add all three blocks before running the sequence.";
        } else if (solution.every((step, index) => step === selected[index])) {
            onComplete();
        } else {
            feedback.textContent = "Read the controller first, then check A before moving the sprite. Clear the blocks and try again.";
        }
    });

    const blocks = choices.map(choice => {
        const block = createActivityButton(choice.text, () => {
            selected.push(choice.id);
            const step = document.createElement("li");
            step.textContent = choice.text;
            sequence.append(step);
            empty.hidden = true;
            block.disabled = true;
            feedback.textContent = "";
            (blocks.find(button => !button.disabled) || run).focus();
        }, true);
        block.classList.add("activity-block");
        return block;
    });

    const clear = createActivityButton("Clear blocks", () => {
        selected.length = 0;
        sequence.replaceChildren();
        empty.hidden = false;

        for (const block of blocks) {
            block.disabled = false;
        }

        feedback.textContent = "";
        blocks[0].focus();
    }, true);

    const actions = document.createElement("div");
    actions.className = "activity-actions";
    actions.append(run, clear);
    available.append(...blocks);
    content.append(instructions, available, sequenceTitle, empty, sequence, actions, feedback);
    return { content };
}

function createLightsOutActivity({ onComplete, onEnterPitLane }) {
    const content = document.createElement("div");
    content.className = "lights-out-activity";
    const instructions = document.createElement("p");
    instructions.textContent = "Press Launch as soon as all five red lights go out.";

    const signal = document.createElement("div");
    signal.className = "lights-out-signal";
    signal.setAttribute("aria-hidden", "true");
    const lights = Array.from({ length: 5 }, () => {
        const light = document.createElement("span");
        light.className = "lights-out-light";
        return light;
    });
    signal.append(...lights);

    const status = document.createElement("p");
    status.className = "lights-out-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-atomic", "true");
    status.textContent = "Ready";

    const best = document.createElement("p");
    best.className = "lights-out-best";

    const actions = document.createElement("div");
    actions.className = "activity-actions";
    const arm = createActivityButton("Arm the lights", armAttempt);
    const launch = createActivityButton("Launch", launchAttempt);
    launch.hidden = true;

    const exit = onEnterPitLane
        ? createActivityButton("Enter Pit Lane", onEnterPitLane, true)
        : createActivityButton("Finish chapter", finishAttempt, true);
    exit.hidden = !onEnterPitLane;
    actions.append(arm, launch, exit);
    content.append(instructions, signal, status, best, actions);

    let phase = "ready";
    let litCount = 0;
    let signalTime = 0;
    let timer;

    function showBest() {
        best.textContent = rooftopProgress.bestReactionMs === null ? "Best: —" : "Best: " + rooftopProgress.bestReactionMs + " ms";
    }

    function setLights(count) {
        litCount = count;
        for (const [index, light] of lights.entries()) {
            light.toggleAttribute("data-lit", index < count);
        }
    }

    function schedule(action, delay) {
        timer = window.setTimeout(() => {
            timer = undefined;
            if (phase === "countdown" && content.closest("dialog")?.open) {
                action();
            }
        }, delay);
    }

    function stopCountdown() {
        window.clearTimeout(timer);
        timer = undefined;
    }

    function lightNext() {
        setLights(litCount + 1);
        if (litCount === lights.length) {
            schedule(() => {
                setLights(0);
                signalTime = performance.now();
                phase = "launch";
                status.textContent = "Lights out. Launch!";
            }, 650 + Math.random() * 1200);
        } else {
            schedule(lightNext, 420);
        }
    }

    function armAttempt() {
        if (phase !== "ready" && phase !== "result" && phase !== "false-start") {
            return;
        }

        phase = "countdown";
        status.textContent = "Wait for the lights to go out.";
        arm.hidden = true;
        launch.hidden = false;
        exit.hidden = !onEnterPitLane;
        launch.focus({ preventScroll: true });
        lightNext();
    }

    function launchAttempt() {
        if (phase !== "countdown" && phase !== "launch") {
            return;
        }

        stopCountdown();

        if (phase === "countdown") {
            phase = "false-start";
            setLights(0);
            status.textContent = "False start. Wait for all five lights to go out.";
        } else {
            phase = "result";
            const reaction = Math.round(performance.now() - signalTime);
            recordLightsOutReaction(reaction);
            status.textContent = "Reaction time: " + reaction + " ms";
            showBest();
        }

        launch.hidden = true;
        arm.hidden = false;
        arm.textContent = "Try again";
        exit.hidden = !onEnterPitLane && phase !== "result";
        (exit.hidden || onEnterPitLane ? arm : exit).focus({ preventScroll: true });
    }

    function finishAttempt() {
        if (phase === "result") {
            onComplete();
        }
    }

    showBest();

    return {
        content,
        dispose() {
            phase = "closed";
            stopCountdown();
        },
    };
}

function createRobotRouteActivity({ onComplete }) {
    const columns = 4;
    const rows = 3;
    const start = [0, 2];
    const flag = [3, 0];
    const trail = new Set(["0,2", "1,2", "1,1", "2,1", "3,1", "3,0"]);
    const directions = [
        { label: "Up", x: 0, y: -1 },
        { label: "Right", x: 1, y: 0 },
        { label: "Down", x: 0, y: 1 },
        { label: "Left", x: -1, y: 0 },
    ];
    const maxCommands = 8;

    const content = document.createElement("div");
    content.className = "terminal-activity robot-activity";
    const instructions = document.createElement("p");
    instructions.textContent = "Guide the robot from [0,2] to the flag at [3,0] using only the teal cells.";
    const grid = document.createElement("div");
    grid.className = "robot-grid";
    grid.setAttribute("role", "img");
    const gridDescription = "Four columns and three rows. Trail: " + [...trail].map(cell => "[" + cell + "]").join(", ") + ".";

    const cells = new Map();
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
            const key = x + "," + y;
            const cell = document.createElement("div");
            cell.className = "robot-cell";
            cell.toggleAttribute("data-trail", trail.has(key));
            const coordinates = document.createElement("span");
            coordinates.className = "robot-coordinates";
            coordinates.textContent = "[" + key + "]";
            cell.append(coordinates);
            grid.append(cell);
            cells.set(key, cell);
        }
    }

    const goal = document.createElement("span");
    goal.className = "robot-flag";
    cells.get(String(flag)).append(goal);
    const robot = document.createElement("span");
    robot.className = "robot-piece";

    const controls = document.createElement("div");
    controls.className = "activity-actions";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Queue a direction");
    const queueLabel = document.createElement("p");
    queueLabel.className = "robot-queue-count";
    queueLabel.setAttribute("role", "status");
    const queue = document.createElement("ol");
    queue.className = "robot-commands";
    queue.setAttribute("aria-label", "Queued directions");

    const feedback = createActivityFeedback();
    feedback.tabIndex = -1;
    const run = createActivityButton("Run robot", runRoute);
    const clear = createActivityButton("Clear route", clearRoute, true);
    const actions = document.createElement("div");
    actions.className = "activity-actions";
    actions.append(run, clear);

    let position = start;
    let rejectedCell;
    let timer;
    let running = false;
    let disposed = false;
    const commands = [];

    const buttons = directions.map(direction => createActivityButton(direction.label, () => {
        if (disposed || running || commands.length >= maxCommands) {
            return;
        }

        commands.push(direction);
        const item = document.createElement("li");
        item.textContent = direction.label;
        queue.append(item);
        feedback.textContent = "";
        updateQueue();
        updateControls();

        if (commands.length === maxCommands) {
            run.focus();
        }
    }, true));

    function moveRobot(next) {
        position = next;
        const cell = cells.get(String(position));

        if (robot.parentElement !== cell) {
            cell.append(robot);
        }
        grid.setAttribute("aria-label", gridDescription + " Robot at [" + position.join(",") + "].");
    }

    function resetRobot() {
        rejectedCell?.removeAttribute("data-rejected");
        rejectedCell = undefined;
        moveRobot(start);
    }

    function updateQueue() {
        queueLabel.textContent = "Queued directions: " + commands.length + " / " + maxCommands;
    }

    function updateControls() {
        for (const button of buttons) {
            button.disabled = running || commands.length >= maxCommands;
        }

        run.disabled = running;
        clear.disabled = running;
    }

    function failRoute(message) {
        running = false;
        feedback.textContent = message;
        updateControls();
        run.focus({ preventScroll: true });
    }

    function schedule(step) {
        timer = window.setTimeout(() => {
            timer = undefined;
            if (!disposed && running && content.closest("dialog")?.open) {
                step();
            }
        }, 160);
    }

    function advanceRoute(index) {
        const direction = commands[index];
        const next = [position[0] + direction.x, position[1] + direction.y];
        const cell = cells.get(String(next));

        if (!cell) {
            failRoute("Step " + (index + 1) + " goes outside the grid. Clear the route and try again.");
            return;
        }

        moveRobot(next);
        if (!trail.has(String(next))) {
            rejectedCell = cell;
            rejectedCell.setAttribute("data-rejected", "");
            failRoute("Step " + (index + 1) + " leaves the teal trail. Clear the route and try again.");
        } else if (next[0] === flag[0] && next[1] === flag[1]) {
            feedback.textContent = "The robot reached the flag!";
            schedule(onComplete);
        } else if (index + 1 === commands.length) {
            failRoute("The robot stopped before the flag. Add more directions or clear the route to try again.");
        } else {
            schedule(() => advanceRoute(index + 1));
        }
    }

    function runRoute() {
        if (disposed || running) {
            return;
        }

        if (commands.length === 0) {
            feedback.textContent = "Queue at least one direction before running the robot.";
            return;
        }

        resetRobot();
        running = true;
        updateControls();
        feedback.textContent = "Robot running.";
        feedback.focus({ preventScroll: true });
        schedule(() => advanceRoute(0));
    }

    function clearRoute() {
        if (disposed || running) {
            return;
        }

        commands.length = 0;
        queue.replaceChildren();
        resetRobot();
        updateQueue();
        updateControls();
        feedback.textContent = "";
        buttons[0].focus();
    }

    controls.append(...buttons);
    content.append(instructions, grid, controls, queueLabel, queue, actions, feedback);
    resetRobot();
    updateQueue();
    return {
        content,
        dispose() {
            disposed = true;
            running = false;
            window.clearTimeout(timer);
        },
    };
}
