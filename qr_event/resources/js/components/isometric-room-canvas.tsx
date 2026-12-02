import { useEffect, useRef } from 'react';

interface GuestWalker {
    /** Normalized room coordinates: u in [0,1] (back-left -> front-right), v in [0,1] (back-right -> front-left) */
    u: number;
    v: number;
    targetU: number;
    targetV: number;
    speed: number;
    pauseUntil: number;
    walkPhase: number;
    shadeIndex: number;
    highlightUntil: number;
    entering: boolean;
}

interface IsometricRoomCanvasProps {
    checkedInCount: number;
    totalRegistered: number;
    isDark: boolean;
    /** Incrementing nonce to spawn a preview guest walking in without modifying DB */
    testEnterTrigger?: number;
}

/**
 * Hard memory cap: no matter how large the event (even 5,000+ guests),
 * at most 140 tiny walker objects exist in memory (~12 KB total).
 */
const MAX_VISIBLE_WALKERS = 140;

const LIGHT_BODY_SHADES = ['#18181B', '#27272A', '#3F3F46', '#52525B', '#09090B'];
const DARK_BODY_SHADES = ['#FAFAFA', '#E4E4E7', '#D4D4D8', '#A1A1AA', '#F4F4F5'];

const LIGHT_HEAD_SHADES = ['#27272A', '#3F3F46', '#18181B', '#52525B', '#111827'];
const DARK_HEAD_SHADES = ['#FFFFFF', '#F4F4F5', '#E4E4E7', '#D4D4D8', '#FAFAFA'];

function randomRoomSpot(): { u: number; v: number } {
    // Keep slightly clear of the stage at back-right (u < 0.24 && v < 0.65) and walls
    for (let tries = 0; tries < 6; tries++) {
        const u = 0.1 + Math.random() * 0.8;
        const v = 0.1 + Math.random() * 0.8;
        if (!(u < 0.24 && v > 0.2 && v < 0.8)) {
            return { u, v };
        }
    }
    return { u: 0.45 + Math.random() * 0.4, v: 0.15 + Math.random() * 0.7 };
}

function randomNearbySpot(u: number, v: number): { u: number; v: number } {
    // 75% of the time take a small, relaxed step nearby; 25% stroll elsewhere in the room
    if (Math.random() < 0.75) {
        const nextU = Math.max(0.1, Math.min(0.9, u + (Math.random() - 0.5) * 0.28));
        const nextV = Math.max(0.1, Math.min(0.9, v + (Math.random() - 0.5) * 0.28));
        if (!(nextU < 0.24 && nextV > 0.2 && nextV < 0.8)) {
            return { u: nextU, v: nextV };
        }
    }
    return randomRoomSpot();
}

export function IsometricRoomCanvas({
    checkedInCount,
    totalRegistered,
    isDark,
    testEnterTrigger = 0,
}: IsometricRoomCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const walkersRef = useRef<GuestWalker[]>([]);
    const pendingEntrancesRef = useRef(0);
    const prevCountRef = useRef<number | null>(null);
    const doorPulseRef = useRef(0);
    const isDarkRef = useRef(isDark);
    const totalRegisteredRef = useRef(Math.max(1, totalRegistered, checkedInCount));

    useEffect(() => {
        isDarkRef.current = isDark;
    }, [isDark]);

    useEffect(() => {
        totalRegisteredRef.current = Math.max(1, totalRegistered, checkedInCount);
    }, [totalRegistered, checkedInCount]);

    // Sync real check-in count -> spawn entering guests or trim if reverted
    useEffect(() => {
        const clamped = Math.max(0, checkedInCount);

        if (prevCountRef.current === null) {
            prevCountRef.current = clamped;
            // Populate already-arrived guests directly inside the room (capped at MAX_VISIBLE_WALKERS)
            const initialCount = Math.min(clamped, MAX_VISIBLE_WALKERS);
            const initial: GuestWalker[] = [];
            for (let i = 0; i < initialCount; i++) {
                const spot = randomRoomSpot();
                const next = randomNearbySpot(spot.u, spot.v);
                initial.push({
                    u: spot.u,
                    v: spot.v,
                    targetU: next.u,
                    targetV: next.v,
                    speed: 0.00055 + Math.random() * 0.00045,
                    pauseUntil: performance.now() + 2500 + Math.random() * 11000,
                    walkPhase: Math.random() * Math.PI * 2,
                    shadeIndex: i % 5,
                    highlightUntil: 0,
                    entering: false,
                });
            }
            walkersRef.current = initial;
            return;
        }

        const delta = clamped - prevCountRef.current;
        prevCountRef.current = clamped;

        if (delta > 0) {
            pendingEntrancesRef.current += Math.min(delta, 25);
        } else if (delta < 0) {
            const targetLen = Math.min(clamped, MAX_VISIBLE_WALKERS);
            if (walkersRef.current.length > targetLen) {
                walkersRef.current.length = targetLen;
            }
        }
    }, [checkedInCount]);

    // Manual Test +1 button -> walks a fresh guest through the doorway
    const prevTestRef = useRef(testEnterTrigger);
    useEffect(() => {
        if (testEnterTrigger !== prevTestRef.current) {
            prevTestRef.current = testEnterTrigger;
            pendingEntrancesRef.current += 1;
        }
    }, [testEnterTrigger]);

    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 960;
        let height = 460;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        const resize = () => {
            const rect = container.getBoundingClientRect();
            width = Math.max(340, Math.floor(rect.width));
            height = Math.max(300, Math.floor(rect.height));
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        resize();
        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);

        const spawnEnteringGuest = (now: number) => {
            const dest = randomRoomSpot();
            doorPulseRef.current = 1;

            // Recycle oldest settled walker when at cap so memory never grows
            if (walkersRef.current.length >= MAX_VISIBLE_WALKERS) {
                walkersRef.current.shift();
            }

            walkersRef.current.push({
                // Spawn just inside the entrance doorway on the front-left edge (v = 0.98, u = 0.5)
                u: 0.46 + (Math.random() - 0.5) * 0.08,
                v: 1.03,
                targetU: dest.u,
                targetV: dest.v,
                speed: 0.0013 + Math.random() * 0.0005,
                pauseUntil: 0,
                walkPhase: 0,
                shadeIndex: Math.floor(Math.random() * 5),
                highlightUntil: now + 2400,
                entering: true,
            });
        };

        let lastFrameAt = performance.now();
        let lastSpawnAt = 0;
        let rafId = 0;

        const drawFrame = (now: number) => {
            // Pause work cleanly when tab is hidden
            if (document.visibilityState === 'hidden') {
                lastFrameAt = now;
                rafId = window.requestAnimationFrame(drawFrame);
                return;
            }

            const dt = Math.min(40, Math.max(8, now - lastFrameAt));
            const dtScale = dt / 16.67;
            lastFrameAt = now;

            // Stagger queued entrances so guests walk through the door naturally
            if (pendingEntrancesRef.current > 0 && now - lastSpawnAt >= 280) {
                spawnEnteringGuest(now);
                pendingEntrancesRef.current -= 1;
                lastSpawnAt = now;
            }

            doorPulseRef.current *= 0.92;

            const walkers = walkersRef.current;

            // Update roaming AI (zero allocations per frame)
            for (let i = 0; i < walkers.length; i++) {
                const w = walkers[i];

                if (now < w.pauseUntil) {
                    continue;
                }

                const du = w.targetU - w.u;
                const dv = w.targetV - w.v;
                const dist = Math.hypot(du, dv);

                if (dist < 0.02) {
                    w.entering = false;
                    // Stand calmly and mingle for 6s - 16s before taking a gentle step
                    w.pauseUntil = now + 6000 + Math.random() * 10000;
                    const next = randomNearbySpot(w.u, w.v);
                    w.targetU = next.u;
                    w.targetV = next.v;
                    w.speed = 0.00055 + Math.random() * 0.00045;
                } else {
                    const stepSize = w.speed * dtScale;
                    w.u += (du / dist) * stepSize;
                    w.v += (dv / dist) * stepSize;
                    w.walkPhase += 0.13 * dtScale;
                }

                // Clamp cleanly inside room once past entrance doorway
                if (!w.entering) {
                    if (w.u < 0.07) w.u = 0.07;
                    if (w.u > 0.93) w.u = 0.93;
                    if (w.v < 0.07) w.v = 0.07;
                    if (w.v > 0.93) w.v = 0.93;
                }
            }

            // Lightweight personal-space nudge so figures don't stack on top of each other
            const sepDist = 0.045;
            const sepDistSq = sepDist * sepDist;
            for (let i = 0; i < walkers.length; i++) {
                const a = walkers[i];
                for (let j = i + 1; j < walkers.length; j++) {
                    const b = walkers[j];
                    const du = b.u - a.u;
                    const dv = b.v - a.v;
                    const dSq = du * du + dv * dv;
                    if (dSq < sepDistSq && dSq > 1e-6) {
                        const d = Math.sqrt(dSq);
                        const push = (sepDist - d) * 0.06;
                        const nu = (du / d) * push;
                        const nv = (dv / d) * push;
                        a.u -= nu;
                        a.v -= nv;
                        b.u += nu;
                        b.v += nv;
                    }
                }
            }

            // Painter's algorithm: sort in-place back-to-front by isometric depth (u + v)
            walkers.sort((a, b) => a.u + a.v - (b.u + b.v));

            // ---- ISOMETRIC PROJECTION ----
            // Diamond floor centered in canvas with crisp 2:1 diagonal perspective
            const maxHalfW = Math.min(width * 0.44, 420);
            const maxHalfH = Math.min(height * 0.34, 210);
            const halfW = Math.min(maxHalfW, maxHalfH * 2);
            const halfH = halfW * 0.5;
            const wallH = Math.min(height * 0.27, 130);

            const originX = width / 2;
            const originY = (height - halfH * 2 + wallH) / 2 + 12;

            // Project normalized (u, v, z) to screen (x, y)
            // (0,0) = back corner, (1,0) = right corner, (0,1) = left corner, (1,1) = front corner
            const toIsoX = (u: number, v: number) => originX + (u - v) * halfW;
            const toIsoY = (u: number, v: number, z = 0) => originY + (u + v) * halfH - z;

            // ---- RENDER ----
            ctx.clearRect(0, 0, width, height);
            const dark = isDarkRef.current;

            const backX = toIsoX(0, 0);
            const backY = toIsoY(0, 0);
            const rightX = toIsoX(1, 0);
            const rightY = toIsoY(1, 0);
            const frontX = toIsoX(1, 1);
            const frontY = toIsoY(1, 1);
            const leftX = toIsoX(0, 1);
            const leftY = toIsoY(0, 1);

            // 1. Back-Left Wall (from (0,1) to (0,0))
            ctx.beginPath();
            ctx.moveTo(leftX, leftY);
            ctx.lineTo(backX, backY);
            ctx.lineTo(backX, backY - wallH);
            ctx.lineTo(leftX, leftY - wallH);
            ctx.closePath();
            ctx.fillStyle = dark ? '#1C1C1F' : '#E4E4E7';
            ctx.fill();

            // 2. Back-Right Wall (from (0,0) to (1,0))
            ctx.beginPath();
            ctx.moveTo(backX, backY);
            ctx.lineTo(rightX, rightY);
            ctx.lineTo(rightX, rightY - wallH);
            ctx.lineTo(backX, backY - wallH);
            ctx.closePath();
            ctx.fillStyle = dark ? '#242428' : '#ECECEF';
            ctx.fill();

            // 3. Floor Diamond
            ctx.beginPath();
            ctx.moveTo(backX, backY);
            ctx.lineTo(rightX, rightY);
            ctx.lineTo(frontX, frontY);
            ctx.lineTo(leftX, leftY);
            ctx.closePath();
            ctx.fillStyle = dark ? '#141416' : '#F4F4F5';
            ctx.fill();

            // Subtle architectural floor grid (6x6 tiles)
            ctx.save();
            ctx.strokeStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(9,9,11,0.06)';
            ctx.lineWidth = 1;
            const tiles = 6;
            for (let i = 1; i < tiles; i++) {
                const t = i / tiles;
                ctx.beginPath();
                ctx.moveTo(toIsoX(t, 0), toIsoY(t, 0));
                ctx.lineTo(toIsoX(t, 1), toIsoY(t, 1));
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(toIsoX(0, t), toIsoY(0, t));
                ctx.lineTo(toIsoX(1, t), toIsoY(1, t));
                ctx.stroke();
            }
            ctx.restore();

            // 4. Minimalist Event Stage along Back-Left Wall (u: 0.04..0.20, v: 0.24..0.76)
            const stageH = 12;
            const sU1 = 0.04;
            const sU2 = 0.2;
            const sV1 = 0.24;
            const sV2 = 0.76;

            // Stage top
            ctx.beginPath();
            ctx.moveTo(toIsoX(sU1, sV1), toIsoY(sU1, sV1, stageH));
            ctx.lineTo(toIsoX(sU2, sV1), toIsoY(sU2, sV1, stageH));
            ctx.lineTo(toIsoX(sU2, sV2), toIsoY(sU2, sV2, stageH));
            ctx.lineTo(toIsoX(sU1, sV2), toIsoY(sU1, sV2, stageH));
            ctx.closePath();
            ctx.fillStyle = dark ? '#27272A' : '#D4D4D8';
            ctx.fill();

            // Stage front face
            ctx.beginPath();
            ctx.moveTo(toIsoX(sU2, sV1), toIsoY(sU2, sV1, stageH));
            ctx.lineTo(toIsoX(sU2, sV2), toIsoY(sU2, sV2, stageH));
            ctx.lineTo(toIsoX(sU2, sV2), toIsoY(sU2, sV2, 0));
            ctx.lineTo(toIsoX(sU2, sV1), toIsoY(sU2, sV1, 0));
            ctx.closePath();
            ctx.fillStyle = dark ? '#18181B' : '#A1A1AA';
            ctx.fill();

            // 5. Entrance Doorway / Check-In Mat on Front-Left Edge (v = 1, u: 0.38..0.58)
            const dU1 = 0.38;
            const dU2 = 0.58;
            ctx.beginPath();
            ctx.moveTo(toIsoX(dU1, 0.92), toIsoY(dU1, 0.92));
            ctx.lineTo(toIsoX(dU2, 0.92), toIsoY(dU2, 0.92));
            ctx.lineTo(toIsoX(dU2, 1.03), toIsoY(dU2, 1.03));
            ctx.lineTo(toIsoX(dU1, 1.03), toIsoY(dU1, 1.03));
            ctx.closePath();
            ctx.fillStyle =
                doorPulseRef.current > 0.1
                    ? `rgba(16, 185, 129, ${0.22 + doorPulseRef.current * 0.45})`
                    : dark
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(9,9,11,0.12)';
            ctx.fill();

            // Entrance Label
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.fillStyle =
                doorPulseRef.current > 0.15
                    ? '#10B981'
                    : dark
                      ? 'rgba(255,255,255,0.45)'
                      : 'rgba(9,9,11,0.45)';
            ctx.fillText('ENTRANCE', toIsoX(0.48, 1.13), toIsoY(0.48, 1.13));
            ctx.restore();

            // Crisp room architectural edge strokes
            ctx.save();
            ctx.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(9,9,11,0.18)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(leftX, leftY - wallH);
            ctx.lineTo(backX, backY - wallH);
            ctx.lineTo(rightX, rightY - wallH);
            ctx.lineTo(rightX, rightY);
            ctx.lineTo(frontX, frontY);
            ctx.lineTo(leftX, leftY);
            ctx.closePath();
            ctx.stroke();

            // Inner wall corner seam
            ctx.beginPath();
            ctx.moveTo(backX, backY - wallH);
            ctx.lineTo(backX, backY);
            ctx.stroke();
            ctx.restore();

            // 6. Draw Minimalist Guests (Head + Body + Ground Shadow)
            // Dynamically scale figures slightly based on expected crowd size
            const reg = totalRegisteredRef.current;
            const scale = reg <= 20 ? 1.15 : reg <= 60 ? 1.0 : reg <= 120 ? 0.88 : 0.78;
            const bodyW = 10 * scale;
            const bodyH = 15 * scale;
            const headR = 5.2 * scale;

            const bodyShades = dark ? DARK_BODY_SHADES : LIGHT_BODY_SHADES;
            const headShades = dark ? DARK_HEAD_SHADES : LIGHT_HEAD_SHADES;

            for (let i = 0; i < walkers.length; i++) {
                const w = walkers[i];
                const sx = toIsoX(w.u, w.v);
                const sy = toIsoY(w.u, w.v);
                const isMoving = now >= w.pauseUntil;
                const bob = isMoving ? Math.abs(Math.sin(w.walkPhase)) * 1.4 * scale : 0;
                const isFresh = now < w.highlightUntil;

                // Emerald arrival ring on floor for newly checked-in guest
                if (isFresh) {
                    const pulse = (w.highlightUntil - now) / 2200;
                    ctx.beginPath();
                    ctx.ellipse(
                        sx,
                        sy,
                        (10 + (1 - pulse) * 8) * scale,
                        (5 + (1 - pulse) * 4) * scale,
                        0,
                        0,
                        Math.PI * 2,
                    );
                    ctx.strokeStyle = `rgba(16, 185, 129, ${Math.min(1, pulse * 1.1)})`;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }

                // Soft elliptical shadow
                ctx.beginPath();
                ctx.ellipse(sx, sy, bodyW * 0.65, bodyW * 0.32, 0, 0, Math.PI * 2);
                ctx.fillStyle = dark ? 'rgba(0,0,0,0.48)' : 'rgba(9,9,11,0.16)';
                ctx.fill();

                // Simple rounded body (pawn/capsule torso)
                const bodyTopY = sy - bodyH - bob;
                ctx.fillStyle = isFresh ? '#10B981' : bodyShades[w.shadeIndex];
                ctx.beginPath();
                ctx.roundRect(sx - bodyW / 2, bodyTopY, bodyW, bodyH, [
                    bodyW * 0.48,
                    bodyW * 0.48,
                    bodyW * 0.28,
                    bodyW * 0.28,
                ]);
                ctx.fill();

                // Simple circular head
                const headCy = bodyTopY - headR * 0.85;
                ctx.beginPath();
                ctx.arc(sx, headCy, headR, 0, Math.PI * 2);
                ctx.fillStyle = isFresh ? '#059669' : headShades[w.shadeIndex];
                ctx.fill();
            }

            rafId = window.requestAnimationFrame(drawFrame);
        };

        rafId = window.requestAnimationFrame(drawFrame);

        return () => {
            window.cancelAnimationFrame(rafId);
            resizeObserver.disconnect();
        };
    }, []);

    return (
        <div ref={containerRef} className="relative h-full w-full min-h-[340px]">
            <canvas ref={canvasRef} className="block h-full w-full" />
        </div>
    );
}
