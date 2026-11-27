/** Draw the Canvas scene in world units, independently of the physics. */
const rooftopScenes = {
    logic: { focusOffset: 0, tint: 0.08 },
    code: { focusOffset: 0.018, tint: 0.10 },
    pit: { focusOffset: 0.033, tint: 0.13 },
    robot: { focusOffset: -0.018, tint: 0.11 },
};

function createRooftopRenderer(canvas, background = null) {
    const context = canvas.getContext("2d");

    if (!context) {
        return null;
    }

    const backdropHeight = 640;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    return {
        draw(chapter, player, collectedEntries, terminal, timestamp, pickupBursts) {
            const density = window.devicePixelRatio || 1;
            const cssWidth = canvas.clientWidth;
            const cssHeight = canvas.clientHeight;
            const width = Math.round(cssWidth * density);
            const height = Math.round(cssHeight * density);

            if (!width || !height) {
                return;
            }

            if (canvas.width !== width || canvas.height !== height) {
                canvas.width = width;
                canvas.height = height;
                context.imageSmoothingQuality = "high";
            }

            // Frame the starting roof above the controls. Short screens keep a readable player
            // by cropping the empty sky independently of the background artwork.
            const playScale = Math.min(cssWidth / 280, Math.max(0.68, cssHeight / 660));
            const viewWidth = cssWidth / playScale;
            const viewHeight = cssHeight / playScale;
            const floorScreenY = Math.min(cssHeight * 0.82, cssHeight - 68);
            const viewTop = 540 - floorScreenY / playScale;
            const maxCameraX = Math.max(0, chapter.length - viewWidth);
            const [doorX, doorY] = chapter.terminal;
            let cameraX = Math.max(0, Math.min(player.x - viewWidth * 0.4, maxCameraX));
            if (terminal.nearby) {
                const clearance = rooftopDoorway.width / 2 + 10;
                cameraX = Math.max(0, Math.min(maxCameraX,
                    Math.max(doorX + clearance - viewWidth, Math.min(cameraX, doorX - clearance))));
            }

            if (cssHeight <= 432 && cssWidth >= 528) {
                // Bring the doorway into the space between the HUD panels on short screens.
                const distance = Math.abs(player.x - doorX);
                const doorFraming = Math.max(0, Math.min(1, (300 - distance) / 200));
                const doorCameraX = Math.max(0, doorX - viewWidth / 2);
                cameraX += (doorCameraX - cameraX) * doorFraming;
            }
            const scene = rooftopScenes[chapter.id];
            const isPitLane = chapter.id === "pit";
            const time = reducedMotion.matches ? 0 : timestamp / 1000;

            const backdropScale = height / backdropHeight;
            const backdropWidth = width / backdropScale;
            context.setTransform(backdropScale, 0, 0, backdropScale, 0, 0);

            if (background?.complete && background.naturalWidth > 0) {
                drawRooftopArtwork(context, background, backdropWidth, backdropHeight, cameraX, scene);
            } else {
                drawRooftopSky(context, backdropWidth, backdropHeight, cameraX);
                context.fillStyle = chapter.color;
                context.globalAlpha = scene.tint;
                context.fillRect(0, 0, backdropWidth, backdropHeight);
                context.globalAlpha = 1;
            }

            if (isPitLane) {
                drawPitCircuit(context, backdropWidth, cameraX, time);
            }

            context.save();
            context.setTransform(width / viewWidth, 0, 0, height / viewHeight, 0, 0);
            context.translate(-cameraX, -viewTop);

            for (const [platforms, ledge] of [[chapter.rooftops, false], [chapter.ledges, true]]) {
                for (const platform of platforms) {
                    const [x, , platformWidth] = platform;
                    if (x < cameraX + viewWidth && x + platformWidth > cameraX) {
                        drawRooftopPlatform(context, platform, viewTop + viewHeight, ledge, chapter.color);
                    }
                }
            }

            for (const entry of chapter.collectibles) {
                if (!collectedEntries.has(entry) && entry.x > cameraX - 16 && entry.x < cameraX + viewWidth + 16) {
                    drawRooftopCollectible(context, entry, chapter.collectibleStyle, chapter.color, time);
                }
            }

            if (doorX + 160 >= cameraX && doorX - 160 <= cameraX + viewWidth) {
                drawRooftopTerminal(context, doorX, doorY, chapter.color, isPitLane, time, terminal.state);
                if (terminal.label) {
                    drawRooftopDoorSign(context, terminal.label, doorX, doorY, player.x, chapter.color,
                        { cameraX, viewWidth, viewTop, playScale, isPitLane });
                }
            }
            if (!reducedMotion.matches) {
                for (const burst of pickupBursts) {
                    drawRooftopPickupBurst(context, burst, timestamp);
                }
            }

            drawRooftopStudent(context, player);
            context.restore();

            return (player.x - cameraX) / viewWidth;
        },
    };
}

function drawRooftopArtwork(context, image, width, height, cameraX, scene) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const extraWidth = Math.max(0, imageWidth - width);
    // Keep the three towers and their shoreline in the narrow portrait crop.
    const focus = (width < height ? 0.8 : 0.63) + scene.focusOffset;
    const parallax = Math.min(cameraX * 0.018, extraWidth * 0.026, 24);
    const x = Math.min(extraWidth, extraWidth * focus + parallax);
    const y = Math.max(0, imageHeight - height) * 0.9;

    context.drawImage(image, -x, -y, imageWidth, imageHeight);
    const shade = context.createLinearGradient(0, 0, 0, height * 0.55);
    shade.addColorStop(0, "#10172130");
    shade.addColorStop(1, "#10172100");
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height * 0.55);
}

function drawRooftopSky(context, width, height, cameraX) {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0d1628");
    sky.addColorStop(0.53, "#243c57");
    sky.addColorStop(0.79, "#654650");
    sky.addColorStop(1, "#402e3d");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const horizon = context.createRadialGradient(width * 0.66, 464, 24, width * 0.66, 464, width * 0.56);
    horizon.addColorStop(0, "#de985243");
    horizon.addColorStop(1, "#de985200");
    context.fillStyle = horizon;
    context.fillRect(0, 0, width, height);

    context.fillStyle = "#fff3de";
    for (let i = 0; i < 30; i++) {
        const x = ((i * 173 + 29) % 1000) / 1000 * width - cameraX * 0.035;
        const y = 25 + (i * 67) % 232;
        const size = i % 5 === 0 ? 2 : 1.4;
        context.globalAlpha = i % 5 === 0 ? 0.78 : 0.42;
        context.fillRect((x + width) % width, y, size, size);
    }
    context.globalAlpha = 1;

    const moonX = width * 0.83 - cameraX * 0.025;
    const moonGlow = context.createRadialGradient(moonX, 112, 14, moonX, 112, 54);
    moonGlow.addColorStop(0, "#ffe6b93d");
    moonGlow.addColorStop(1, "#ffe6b900");
    context.fillStyle = moonGlow;
    context.fillRect(moonX - 54, 58, 108, 108);
    context.fillStyle = "#f7ebd8";
    context.beginPath();
    context.arc(moonX, 112, 17, 0, Math.PI * 2);
    context.fill();

    drawRooftopSkyline(context, width, height, cameraX * 0.12, 62, 82, "#3a3b54", "#a0766e");
    drawRooftopSkyline(context, width, height, cameraX * 0.21, 97, 112, "#263448", "#ad7757");

    const towersX = width * 0.57 - cameraX * 0.105;
    const towerScale = Math.min(1, width / 490);
    context.save();
    context.translate(towersX, 510);
    context.scale(towerScale, towerScale);
    drawFlameTower(context, -79, 0, 57, 206, 1);
    drawFlameTower(context, 73, 7, 65, 225, -1);
    drawFlameTower(context, 0, 0, 78, 264, 1);
    context.restore();

    drawRooftopSkyline(context, width, height, cameraX * 0.32, 115, 82, "#1a2739", "#bd895e");
}

function drawRooftopSkyline(context, width, height, offset, spacing, skylineHeight, color, windowLight) {
    const first = Math.floor(offset / spacing);
    const last = Math.ceil((offset + width) / spacing);

    for (let i = first; i < last; i++) {
        const x = Math.round(i * spacing - offset);
        const roof = height - skylineHeight - (i * 53 + spacing) % 125;
        const buildingWidth = spacing - 7;
        const setback = 8 + i % 3 * 4;
        context.fillStyle = color;
        context.fillRect(x, roof, buildingWidth, height - roof);
        context.fillRect(x + setback, roof - 8 - i % 4 * 3, buildingWidth * 0.46, 18);

        if (i % 3 === 0) {
            context.fillRect(x + setback + 8, roof - 26, 2, 20);
        }

        for (let y = roof + 17, row = 0; y < height - 5; y += 21, row++) {
            for (let column = 0; 11 + column * 17 < buildingWidth - 7; column++) {
                if ((i * 3 + column * 5 + row * 7) % 11 < 3) {
                    context.fillStyle = windowLight;
                    context.fillRect(x + 11 + column * 17, y, 5, row % 3 === 0 ? 8 : 5);
                }
            }
        }
    }
}

function drawFlameTower(context, x, y, width, height, facing) {
    context.save();
    context.translate(x, y);
    context.scale(facing, 1);
    context.beginPath();
    context.moveTo(-width * 0.51, 0);
    context.bezierCurveTo(-width * 0.49, -height * 0.53, -width * 0.27, -height * 0.92, width * 0.18, -height);
    context.bezierCurveTo(width * 0.15, -height * 0.72, width * 0.56, -height * 0.35, width * 0.53, 0);
    context.closePath();

    const glass = context.createLinearGradient(-width * 0.4, -height, width * 0.45, 0);
    glass.addColorStop(0, "#7593a5");
    glass.addColorStop(0.43, "#3d6074");
    glass.addColorStop(1, "#263647");
    context.fillStyle = glass;
    context.fill();
    context.strokeStyle = "#82a1ad86";
    context.lineWidth = 1.4;
    context.stroke();
    context.clip();

    for (let floor = 1; floor * 8 < height; floor++) {
        const floorY = -height + floor * 8;
        context.fillStyle = floor % 5 === 0 ? "#ffba7a9c" : "#bad8da36";
        context.fillRect(-width, floorY, width * 2, floor % 5 === 0 ? 2 : 1);
    }

    context.fillStyle = "#b8d4d72c";
    context.fillRect(-width * 0.21, -height, width * 0.11, height);
    context.restore();
}

function drawRooftopPlatform(context, platform, viewHeight, ledge, color) {
    const [x, y, width] = platform;
    const depth = ledge ? 17 : Math.max(24, viewHeight - y);
    const facade = context.createLinearGradient(x, y, x, y + depth);
    facade.addColorStop(0, ledge ? "#324759" : "#273a4c");
    facade.addColorStop(1, ledge ? "#1a2939" : "#101c2b");
    context.fillStyle = facade;
    context.fillRect(x, y, width, depth);

    if (ledge) {
        context.fillStyle = "#121e2b";
        context.fillRect(x + 8, y + 17, 7, 9);
        context.fillRect(x + width - 15, y + 17, 7, 9);
    } else {
        context.fillStyle = "#101d2c";
        context.fillRect(x, y + 10, 7, depth - 10);
        context.fillRect(x + width - 7, y + 10, 7, depth - 10);

        for (let floorY = y + 25; floorY + 16 <= viewHeight; floorY += 34) {
            for (let windowX = x + 18, column = 0; windowX + 17 < x + width - 12; windowX += 44, column++) {
                const warm = (column * 3 + Math.floor(floorY / 34) + Math.floor(x / 60)) % 8 < 6;
                context.fillStyle = "#152336";
                context.fillRect(windowX - 2, floorY - 3, 19, 21);
                context.fillStyle = warm ? "#dba26c" : "#30465a";
                context.fillRect(windowX, floorY, 15, 14);
                context.fillStyle = warm ? "#785443" : "#202f42";
                context.fillRect(windowX + 7, floorY, 1.5, 14);
                context.fillRect(windowX, floorY + 7, 15, 1.5);
                context.fillStyle = "#4e5e6b";
                context.fillRect(windowX - 2, floorY + 15, 19, 2);
            }

            context.fillStyle = "#43596a";
            context.fillRect(x + 7, floorY - 8, width - 14, 1.5);
        }
    }

    context.fillStyle = "#101721";
    context.fillRect(x, y + 3, width, 8);
    context.fillStyle = "#576c7c";
    context.fillRect(x, y + 7, width, 3);
    context.fillStyle = ledge ? color : "#cdd6da";
    context.fillRect(x, y, width, 3);
    context.fillRect(x, y + 3, 2, 5);
    context.fillRect(x + width - 2, y + 3, 2, 5);
}

function pitCircuitPoint(phase, centerX, radiusX) {
    const x = (Math.cos(phase) + Math.sin(phase * 2) * 0.17) * radiusX;
    return [centerX + x, 471 + Math.sin(phase) * 61 + Math.sin(phase * 3) * 7 + x * 0.035];
}

function drawPitCircuit(context, width, cameraX, time) {
    const centerX = width * 0.52 - cameraX * 0.13;
    const radiusX = Math.min(width * 0.41, 480);
    context.save();
    context.beginPath();

    for (let step = 0; step < 72; step++) {
        const [x, y] = pitCircuitPoint(step / 72 * Math.PI * 2, centerX, radiusX);
        if (step === 0) {
            context.moveTo(x, y);
        } else {
            context.lineTo(x, y);
        }
    }

    context.closePath();
    context.lineJoin = "round";
    context.strokeStyle = "#101521";
    context.lineWidth = 28;
    context.stroke();
    context.strokeStyle = "#9c7779";
    context.lineWidth = 21;
    context.stroke();
    context.setLineDash([11, 10]);
    context.strokeStyle = "#b55158";
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = "#222a38";
    context.lineWidth = 16;
    context.stroke();
    context.setLineDash([9, 15]);
    context.lineDashOffset = -time * 7;
    context.strokeStyle = "#6b6870";
    context.lineWidth = 1.2;
    context.stroke();

    for (const [phase, paint] of [[time * 0.9 + 0.55, "#ff957b"], [time * 0.76 + 3.5, "#e6d4bc"]]) {
        const [x, y] = pitCircuitPoint(phase, centerX, radiusX);
        const [nextX, nextY] = pitCircuitPoint(phase + 0.018, centerX, radiusX);
        context.save();
        context.translate(x, y);
        context.rotate(Math.atan2(nextY - y, nextX - x));
        context.fillStyle = "#eec99032";
        context.fillRect(6, -4, 16, 8);
        context.fillStyle = "#151923";
        context.fillRect(-9, -4, 18, 8);
        context.fillStyle = paint;
        context.fillRect(-8, -3, 16, 6);
        context.fillStyle = "#fff3de";
        context.fillRect(6, -3, 3, 2);
        context.fillRect(6, 1, 3, 2);
        context.restore();
    }

    context.restore();
}

function drawRooftopCollectible(context, entry, style, color, time) {
    const float = Math.round(Math.sin(time * 2.5 + entry.x * 0.02) * 3);
    context.save();
    context.translate(entry.x, entry.y + float);
    context.fillStyle = color;
    context.globalAlpha = 0.19;
    context.fillRect(-15, -15, 30, 30);
    context.globalAlpha = 1;
    context.fillStyle = "#101721";
    context.fillRect(-12, -12, 24, 24);
    context.fillStyle = color;

    switch (style) {
        case "power-cell":
            context.fillRect(-8, -9, 16, 20);
            context.fillRect(-4, -13, 8, 4);
            context.fillStyle = "#192630";
            context.beginPath();
            context.moveTo(2, -6);
            context.lineTo(-4, 1);
            context.lineTo(0, 1);
            context.lineTo(-1, 7);
            context.lineTo(5, -1);
            context.lineTo(1, -1);
            context.closePath();
            context.fill();
            break;
        case "code-block":
            context.fillRect(-12, -9, 24, 18);
            context.fillRect(-8, -12, 14, 3);
            context.fillStyle = "#192630";
            context.font = "bold 13px monospace";
            context.textAlign = "center";
            context.fillText("<>", 0, 5);
            break;
        case "pit-pass":
            context.fillRect(-10, -7, 20, 18);
            context.fillRect(-4, -12, 8, 5);
            context.fillStyle = "#192630";
            context.fillRect(-2, -10, 4, 3);
            context.fillRect(-10, -3, 20, 4);
            context.fillRect(-6, 5, 8, 2);
            break;
        case "sensor-chip":
            context.fillRect(-9, -9, 18, 18);

            for (let y = -7; y <= 5; y += 6) {
                context.fillRect(-13, y, 4, 2);
                context.fillRect(9, y, 4, 2);
            }

            context.fillStyle = "#192630";
            context.fillRect(-5, -5, 10, 10);
            context.fillStyle = color;
            context.fillRect(-2, -2, 4, 4);
            break;
    }

    context.restore();
}

function drawRooftopPickupBurst(context, burst, timestamp) {
    const progress = Math.min(1, Math.max(0, (timestamp - burst.start) / (burst.end - burst.start)));
    context.save();
    context.globalAlpha = (1 - progress) ** 1.35;

    for (let particle = 0; particle < 12; particle++) {
        const angle = particle * Math.PI / 6 + burst.x * 0.03;
        const distance = 7 + (19 + particle % 3 * 9) * progress;
        const x = Math.round(burst.x + Math.cos(angle) * distance);
        const y = Math.round(burst.y + Math.sin(angle) * distance + 12 * progress ** 2);
        const size = particle % 3 === 0 ? 5 : 3;
        context.fillStyle = particle % 3 === 0 ? "#fff3de" : burst.color;
        context.fillRect(x, y, size, size);
    }

    context.restore();
}

function drawRooftopTerminal(context, x, y, color, isPitLane, time, state) {
    const { width, height } = rooftopDoorway;
    const left = x - width / 2;
    const top = y - height;
    const lit = state !== "locked";
    const trim = lit ? color : "#7a8995";

    context.save();
    context.fillStyle = "#111a27";
    context.fillRect(left, top, width, height);
    context.fillStyle = "#334758";
    context.fillRect(left + 3, top + 3, width - 6, height - 3);

    const interior = context.createLinearGradient(x, top + 17, x, y);
    if (lit) {
        interior.addColorStop(0, color + "d9");
        interior.addColorStop(0.26, color + "40");
        interior.addColorStop(1, "#15212e");
    } else {
        interior.addColorStop(0, "#354755");
        interior.addColorStop(1, "#1b2531");
    }
    context.fillStyle = interior;
    context.fillRect(left + 12, top + 16, width - 24, height - 21);

    context.fillStyle = trim;
    context.fillRect(left + 3, top + 3, width - 6, 3);
    context.fillRect(left + 8, top + 16, 4, height - 22);
    context.fillRect(left + width - 12, top + 16, 4, height - 22);

    if (state === "ready") {
        context.save();
        context.globalAlpha = 0.77 + Math.sin(time * 2) * 0.08;
        context.shadowColor = color;
        context.shadowBlur = 14;
        context.fillStyle = color;
        context.fillRect(x - 26, top + 10, 52, 6);
        context.fillRect(x - 26, y - 7, 52, 2);
        context.restore();
    } else {
        context.fillRect(x - 26, top + 10, 52, 4);
    }

    context.fillStyle = "#0f1723";
    context.fillRect(x - 15, top + 43, 30, 30);
    context.strokeStyle = trim;
    context.lineWidth = 2;
    context.strokeRect(x - 15, top + 43, 30, 30);
    context.lineJoin = "round";
    context.lineCap = "round";

    if (state === "locked") {
        context.fillStyle = "#a5b0b8";
        context.fillRect(x - 7, top + 55, 14, 10);
        context.beginPath();
        context.arc(x, top + 55, 4.5, Math.PI, Math.PI * 2);
        context.stroke();
    } else {
        context.beginPath();
        if (state === "completed") {
            context.moveTo(x - 7, top + 58);
            context.lineTo(x - 2, top + 63);
            context.lineTo(x + 8, top + 53);
        } else {
            context.moveTo(x - 4, top + 51);
            context.lineTo(x + 4, top + 58);
            context.lineTo(x - 4, top + 65);
        }
        context.stroke();
    }

    context.fillStyle = "#0f1723";
    context.fillRect(left - 3, y - 5, width + 6, 5);
    context.fillStyle = trim;
    context.fillRect(left - 1, y - 5, width + 2, 2);
    if (isPitLane) {
        drawPitStartingLights(context, x, top - 25, time);
    }
    context.restore();
}

function drawRooftopDoorSign(context, label, doorX, doorY, playerX, color, view) {
    const { cameraX, viewWidth, viewTop, playScale, isPitLane } = view;
    const viewportEnd = cameraX + viewWidth;
    context.save();
    context.font = "700 " + Math.max(15, 13 / playScale) + "px Roboto, sans-serif";
    const width = context.measureText(label).width + 24;
    const height = Math.max(24, 21 / playScale);
    const idealY = doorY - rooftopDoorway.height - height - (isPitLane ? 42 : 9);
    const minimumY = viewTop + 148 / playScale;
    const y = Math.max(idealY, minimumY);

    let centerX = doorX;
    if (idealY < minimumY) {
        const preferredSide = playerX <= doorX ? 1 : -1;
        const sideOffset = rooftopDoorway.width / 2 + width / 2 + 8;
        const besideDoor = doorX + preferredSide * sideOffset;
        if (besideDoor - width / 2 >= cameraX && besideDoor + width / 2 <= viewportEnd) {
            centerX = besideDoor;
        }
    }

    const x = Math.max(cameraX + 5, Math.min(centerX - width / 2, viewportEnd - width - 5));
    context.fillStyle = "#101721f5";
    context.fillRect(x, y, width, height);
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    context.fillStyle = "#fff3de";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, x + width / 2, y + height / 2);
    context.restore();
}

function drawPitStartingLights(context, x, y, time) {
    context.fillStyle = "#263141";
    context.fillRect(x - 32, y + 12, 4, 15);
    context.fillRect(x + 28, y + 12, 4, 15);
    context.fillStyle = "#141b27";
    context.fillRect(x - 49, y - 12, 98, 24);
    context.fillStyle = "#526274";
    context.fillRect(x - 49, y - 12, 98, 2);

    for (let light = 0; light < 5; light++) {
        const lampX = x - 36 + light * 18;
        context.fillStyle = "#ef485d";
        context.globalAlpha = 0.20 + Math.sin(time * 2 + light * 0.55) * 0.045;
        context.beginPath();
        context.arc(lampX, y, 8, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 1;
        context.fillStyle = "#ff5c69";
        context.beginPath();
        context.arc(lampX, y, 4.8, 0, Math.PI * 2);
        context.fill();
    }
}

function drawRooftopStudent(context, player) {
    const step = player.grounded && Math.abs(player.vx) > 8
        ? Math.round(Math.sin(player.stride / 9) * 4)
        : 0;
    const lift = player.grounded ? 0 : 3;
    context.save();
    context.translate(Math.round(player.x), Math.round(player.y));
    context.scale(player.facing, 1);

    context.fillStyle = "#2b2835";
    context.fillRect(-14, -33, 10, 17);
    context.fillStyle = "#745a52";
    context.fillRect(-14, -31, 6, 11);

    context.fillStyle = "#243043";
    context.fillRect(-7 + step, -15, 6, 12 - lift);
    context.fillRect(1 - step, -15, 6, 12);
    context.fillStyle = "#fff3de";
    context.fillRect(-7 + step, -3 - lift, 8, 3);
    context.fillRect(1 - step, -3, 8, 3);

    context.fillStyle = "#9ce6c1";
    context.fillRect(-8, -33, 16, 19);
    context.fillStyle = "#64a890";
    context.fillRect(-6, -33, 3, 17);
    context.fillRect(6, -29, 5, 10);
    context.fillStyle = "#e3ac87";
    context.fillRect(7, -22, 4, 5);
    context.fillRect(-5, -44, 13, 11);
    context.fillRect(8, -40, 3, 4);
    context.fillStyle = "#312934";
    context.fillRect(-7, -46, 15, 5);
    context.fillRect(-7, -41, 4, 6);
    context.fillRect(5, -41, 2, 2);

    context.restore();
}
