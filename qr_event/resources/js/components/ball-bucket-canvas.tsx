import { useEffect, useRef } from 'react';

interface Ball {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    shadeIndex: number;
    highlightUntil: number;
    inBucket: boolean;
}

interface BallBucketCanvasProps {
    checkedInCount: number;
    totalRegistered: number;
    isDark: boolean;
    /** Incrementing nonce to fire an extra preview ball without changing real DB count */
    testLaunchTrigger?: number;
}

const MAX_RENDERED_BALLS = 240;

const LIGHT_BALL_SHADES = ['#09090B', '#18181B', '#27272A', '#3F3F46', '#111827'];
const DARK_BALL_SHADES = ['#FAFAFA', '#F4F4F5', '#E4E4E7', '#D4D4D8', '#FFFFFF'];

/**
 * Push a circle cleanly onto the positive (inward) side of a directed wall line from (x1, y1) -> (x2, y2).
 * Unlike thin segment collisions, a signed half-space plane NEVER flips normals, so balls
 * can mathematically NEVER clip through the bucket walls or floor even under heavy stacking.
 */
function constrainToInwardPlane(
    ball: Ball,
    px: number,
    py: number,
    nx: number,
    ny: number,
    restitution: number,
) {
    // Signed distance from plane along inward normal (nx, ny)
    const dist = (ball.x - px) * nx + (ball.y - py) * ny;
    if (dist < ball.r) {
        const penetration = ball.r - dist;
        ball.x += nx * penetration;
        ball.y += ny * penetration;

        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
            const impactSpeed = -vn;
            // Lively bounce on real impacts, calm zero-jitter settle when slow
            const effRestitution =
                impactSpeed < 1.35 ? 0 : impactSpeed < 2.6 ? restitution * 0.45 : restitution;
            ball.vx -= (1 + effRestitution) * vn * nx;
            ball.vy -= (1 + effRestitution) * vn * ny;

            // Tangential rolling damping so resting balls come to a gentle stop
            const tx = -ny;
            const ty = nx;
            const vt = ball.vx * tx + ball.vy * ty;
            ball.vx -= vt * 0.08 * tx;
            ball.vy -= vt * 0.08 * ty;
        }
    }
}

export function BallBucketCanvas({
    checkedInCount,
    totalRegistered,
    isDark,
    testLaunchTrigger = 0,
}: BallBucketCanvasProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const ballsRef = useRef<Ball[]>([]);
    const pendingLaunchesRef = useRef(0);
    const prevCountRef = useRef<number | null>(null);
    const cannonRecoilRef = useRef(0);
    const isDarkRef = useRef(isDark);
    const totalRegisteredRef = useRef(Math.max(1, totalRegistered, checkedInCount));

    useEffect(() => {
        isDarkRef.current = isDark;
    }, [isDark]);

    useEffect(() => {
        totalRegisteredRef.current = Math.max(1, totalRegistered, checkedInCount);
    }, [totalRegistered, checkedInCount]);

    // Queue balls on initial mount and whenever checkedInCount grows live
    useEffect(() => {
        const clamped = Math.max(0, checkedInCount);

        if (prevCountRef.current === null) {
            prevCountRef.current = clamped;
            pendingLaunchesRef.current = Math.min(clamped, MAX_RENDERED_BALLS);
            return;
        }

        const delta = clamped - prevCountRef.current;
        prevCountRef.current = clamped;

        if (delta > 0) {
            pendingLaunchesRef.current += Math.min(delta, 40);
        } else if (delta < 0) {
            const targetBallCount = Math.min(clamped, MAX_RENDERED_BALLS);
            if (ballsRef.current.length > targetBallCount) {
                ballsRef.current = ballsRef.current.slice(0, targetBallCount);
            }
        }
    }, [checkedInCount]);

    // Manual Test +1 trigger
    const prevTestRef = useRef(testLaunchTrigger);
    useEffect(() => {
        if (testLaunchTrigger !== prevTestRef.current) {
            prevTestRef.current = testLaunchTrigger;
            pendingLaunchesRef.current += 1;
        }
    }, [testLaunchTrigger]);

    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 900;
        let height = 460;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        const resize = () => {
            const rect = container.getBoundingClientRect();
            width = Math.max(320, Math.floor(rect.width));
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

        const getGeometry = () => {
            const bucketWTop = Math.min(width * 0.54, 480);
            const bucketWBottom = bucketWTop * 0.78;
            const bucketH = Math.min(height * 0.64, 340);
            const cx = width / 2;
            const bottomY = height - 28;
            const topY = bottomY - bucketH;
            const topLeftX = cx - bucketWTop / 2;
            const topRightX = cx + bucketWTop / 2;
            const bottomLeftX = cx - bucketWBottom / 2;
            const bottomRightX = cx + bucketWBottom / 2;

            // Precomputed unit inward normals for Left Wall, Right Wall, and Bottom Floor
            const ldx = bottomLeftX - topLeftX;
            const ldy = bottomY - topY;
            const lLen = Math.hypot(ldx, ldy);
            // Inward normal for left wall points right (+x) and slightly up (-y)
            const leftNx = ldy / lLen;
            const leftNy = -ldx / lLen;

            const rdx = bottomRightX - topRightX;
            const rdy = bottomY - topY;
            const rLen = Math.hypot(rdx, rdy);
            // Inward normal for right wall points left (-x) and slightly up (-y)
            const rightNx = -rdy / rLen;
            const rightNy = rdx / rLen;

            // Connected cannon arm bolted directly onto the bucket's upper-left rim
            const pivotX = topLeftX - 18;
            const pivotY = topY - 30;
            const barrelLength = 42;
            const aimAngle = -0.34;
            const muzzleX = pivotX + Math.cos(aimAngle) * barrelLength;
            const muzzleY = pivotY + Math.sin(aimAngle) * barrelLength;

            return {
                cx,
                topY,
                bottomY,
                bucketH,
                topLeftX,
                topRightX,
                bottomLeftX,
                bottomRightX,
                bucketWTop,
                bucketWBottom,
                leftNx,
                leftNy,
                rightNx,
                rightNy,
                cannon: { pivotX, pivotY, barrelLength, aimAngle, muzzleX, muzzleY },
            };
        };

        // Size balls strictly from totalRegistered with comfortable packing headroom so they never crush out
        const computeTargetBallRadius = () => {
            const g = getGeometry();
            const bucketArea = ((g.bucketWTop + g.bucketWBottom) / 2) * g.bucketH;
            const registered = Math.min(Math.max(totalRegisteredRef.current, 1), MAX_RENDERED_BALLS);
            const idealR = Math.sqrt((bucketArea * 0.5) / (registered * Math.PI));
            const maxSensibleR = Math.min(g.bucketWBottom * 0.22, g.bucketH * 0.2, 40);
            return Math.max(6.5, Math.min(maxSensibleR, idealR));
        };

        const spawnBall = (now: number) => {
            const g = getGeometry();
            const r = computeTargetBallRadius();
            const gravity = 0.48;

            // Aim cleanly into the middle 50% of the bucket mouth so it never clips the outer edge
            const targetX = g.cx + (Math.random() - 0.5) * (g.bucketWTop * 0.44);
            const targetY = g.topY + Math.max(16, r);
            const flightFrames = 22 + Math.random() * 6;
            const vx = (targetX - g.cannon.muzzleX) / flightFrames;
            const vy =
                (targetY - g.cannon.muzzleY - 0.5 * gravity * flightFrames * flightFrames) /
                flightFrames;

            cannonRecoilRef.current = 1;

            if (ballsRef.current.length >= MAX_RENDERED_BALLS) {
                ballsRef.current.shift();
            }

            ballsRef.current.push({
                x: g.cannon.muzzleX,
                y: g.cannon.muzzleY,
                vx,
                vy,
                r,
                shadeIndex: Math.floor(Math.random() * 5),
                highlightUntil: now + 1300,
                inBucket: false,
            });
        };

        let lastSpawnAt = 0;
        let rafId = 0;

        const step = (now: number) => {
            if (document.visibilityState === 'hidden') {
                rafId = window.requestAnimationFrame(step);
                return;
            }

            const g = getGeometry();
            const gravity = 0.48;
            const targetR = computeTargetBallRadius();

            const spawnGapMs = pendingLaunchesRef.current > 15 ? 55 : 165;
            if (pendingLaunchesRef.current > 0 && now - lastSpawnAt >= spawnGapMs) {
                spawnBall(now);
                pendingLaunchesRef.current -= 1;
                lastSpawnAt = now;
            }

            cannonRecoilRef.current *= 0.8;

            const balls = ballsRef.current;

            // Smooth radius adaptation if totalRegistered changes
            for (let i = 0; i < balls.length; i++) {
                const b = balls[i];
                if (Math.abs(targetR - b.r) > 0.05) {
                    b.r += (targetR - b.r) * 0.1;
                }
            }

            // 2 physics sub-steps per frame: prevents high-speed tunneling & keeps stacked balls rock-steady
            const subSteps = 2;
            const subDt = 1 / subSteps;

            for (let s = 0; s < subSteps; s++) {
                for (let i = 0; i < balls.length; i++) {
                    const b = balls[i];
                    b.vy += gravity * subDt;
                    b.vx *= 0.996;
                    b.vy *= 0.996;
                    b.x += b.vx * subDt;
                    b.y += b.vy * subDt;

                    // Lock ball into bucket interior half-spaces as soon as it drops into the open mouth
                    if (
                        !b.inBucket &&
                        b.vy > 0 &&
                        b.y >= g.topY + b.r * 0.2 &&
                        b.x > g.topLeftX &&
                        b.x < g.topRightX
                    ) {
                        b.inBucket = true;
                    }
                }

                // Relax overlaps gently (3 iterations) + calm ball-to-ball bounce
                const solverIters = 3;
                for (let iter = 0; iter < solverIters; iter++) {
                    for (let i = 0; i < balls.length; i++) {
                        const a = balls[i];
                        if (!a.inBucket) continue;

                        for (let j = i + 1; j < balls.length; j++) {
                            const b = balls[j];
                            if (!b.inBucket) continue;

                            const dx = b.x - a.x;
                            const dy = b.y - a.y;
                            const minDist = a.r + b.r;
                            const distSq = dx * dx + dy * dy;

                            if (distSq < minDist * minDist && distSq > 1e-6) {
                                const dist = Math.sqrt(distSq);
                                const nx = dx / dist;
                                const ny = dy / dist;
                                // Soft positional correction (0.42 each) eliminates restless jitter
                                const overlap = (minDist - dist) * 0.42;

                                a.x -= nx * overlap;
                                a.y -= ny * overlap;
                                b.x += nx * overlap;
                                b.y += ny * overlap;

                                if (iter === 0 && s === 0) {
                                    const rvx = b.vx - a.vx;
                                    const rvy = b.vy - a.vy;
                                    const vn = rvx * nx + rvy * ny;
                                    if (vn < 0) {
                                        const impactSpeed = -vn;
                                        // Crisp bounce on energetic hits, zero bounce when already resting
                                        const bounce =
                                            impactSpeed < 1.5
                                                ? 0
                                                : impactSpeed < 3.0
                                                  ? 0.25
                                                  : 0.45;
                                        const impulse = -(1 + bounce) * 0.5 * vn;
                                        a.vx -= impulse * nx;
                                        a.vy -= impulse * ny;
                                        b.vx += impulse * nx;
                                        b.vy += impulse * ny;

                                        // Mild damping when touching another ball
                                        a.vx *= 0.985;
                                        a.vy *= 0.985;
                                        b.vx *= 0.985;
                                        b.vy *= 0.985;
                                    }
                                }
                            }
                        }
                    }

                    // Hard inward half-space bucket walls + floor (zero clipping possible!)
                    for (let i = 0; i < balls.length; i++) {
                        const b = balls[i];
                        if (!b.inBucket) continue;

                        // Left tapered wall (inward normal points right & slightly up)
                        constrainToInwardPlane(
                            b,
                            g.topLeftX + 2.5,
                            g.topY,
                            g.leftNx,
                            g.leftNy,
                            0.64,
                        );
                        // Right tapered wall (inward normal points left & slightly up)
                        constrainToInwardPlane(
                            b,
                            g.topRightX - 2.5,
                            g.topY,
                            g.rightNx,
                            g.rightNy,
                            0.64,
                        );
                        // Bottom floor (inward normal points straight up: 0, -1)
                        constrainToInwardPlane(b, g.cx, g.bottomY - 2.5, 0, -1, 0.7);
                    }
                }
            }

            // Quietly sleep micro-velocities so settled balls rest rock-still
            for (let i = 0; i < balls.length; i++) {
                const b = balls[i];
                if (b.inBucket && Math.abs(b.vx) < 0.08 && Math.abs(b.vy) < 0.08) {
                    b.vx = 0;
                    b.vy = 0;
                }
            }

            // ---- RENDER ----
            ctx.clearRect(0, 0, width, height);
            const dark = isDarkRef.current;

            // 1. Bucket interior fill + capacity ticks
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(g.topLeftX, g.topY);
            ctx.lineTo(g.bottomLeftX, g.bottomY);
            ctx.lineTo(g.bottomRightX, g.bottomY);
            ctx.lineTo(g.topRightX, g.topY);
            ctx.closePath();
            ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(9, 9, 11, 0.035)';
            ctx.fill();

            ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(9, 9, 11, 0.14)';
            ctx.lineWidth = 1.5;
            [0.25, 0.5, 0.75].forEach((ratio) => {
                const ty = g.bottomY - g.bucketH * ratio;
                const lx = g.bottomLeftX + (g.topLeftX - g.bottomLeftX) * ratio;
                ctx.beginPath();
                ctx.moveTo(lx + 4, ty);
                ctx.lineTo(lx + 18, ty);
                ctx.stroke();
            });
            ctx.restore();

            // 2. Balls
            const shades = dark ? DARK_BALL_SHADES : LIGHT_BALL_SHADES;
            for (let i = 0; i < balls.length; i++) {
                const b = balls[i];
                const isFresh = now < b.highlightUntil;

                ctx.beginPath();
                ctx.arc(b.x, b.y, Math.max(2, b.r - 0.5), 0, Math.PI * 2);
                ctx.fillStyle = isFresh ? '#10B981' : shades[b.shadeIndex];
                ctx.fill();

                ctx.beginPath();
                ctx.arc(
                    b.x - b.r * 0.28,
                    b.y - b.r * 0.28,
                    Math.max(1.8, b.r * 0.22),
                    0,
                    Math.PI * 2,
                );
                ctx.fillStyle =
                    dark && !isFresh ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.3)';
                ctx.fill();
            }

            // 3. Bucket outline
            ctx.save();
            ctx.strokeStyle = dark ? '#F4F4F5' : '#09090B';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(g.topLeftX - 10, g.topY);
            ctx.lineTo(g.topLeftX, g.topY);
            ctx.lineTo(g.bottomLeftX, g.bottomY);
            ctx.lineTo(g.bottomRightX, g.bottomY);
            ctx.lineTo(g.topRightX, g.topY);
            ctx.lineTo(g.topRightX + 10, g.topY);
            ctx.stroke();
            ctx.restore();

            // 4. Connected Rim-Mounted Launcher Arm
            ctx.save();
            ctx.strokeStyle = dark ? '#D4D4D8' : '#18181B';
            ctx.lineWidth = 8;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(g.topLeftX - 6, g.topY);
            ctx.lineTo(g.cannon.pivotX, g.topY);
            ctx.lineTo(g.cannon.pivotX, g.cannon.pivotY);
            ctx.stroke();

            ctx.fillStyle = dark ? '#A1A1AA' : '#3F3F46';
            ctx.beginPath();
            ctx.roundRect(g.topLeftX - 12, g.topY - 6, 18, 12, 3);
            ctx.fill();

            ctx.fillStyle = dark ? '#FAFAFA' : '#09090B';
            ctx.beginPath();
            ctx.arc(g.cannon.pivotX, g.cannon.pivotY, 11, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(g.cannon.pivotX, g.cannon.pivotY);
            ctx.rotate(g.cannon.aimAngle);
            ctx.translate(-cannonRecoilRef.current * 8, 0);

            ctx.fillStyle = dark ? '#F4F4F5' : '#09090B';
            ctx.beginPath();
            ctx.roundRect(0, -10, g.cannon.barrelLength, 20, 6);
            ctx.fill();

            ctx.fillStyle =
                cannonRecoilRef.current > 0.12
                    ? '#10B981'
                    : dark
                      ? '#71717A'
                      : '#52525B';
            ctx.beginPath();
            ctx.roundRect(g.cannon.barrelLength - 6, -12, 8, 24, 3);
            ctx.fill();
            ctx.restore();

            rafId = window.requestAnimationFrame(step);
        };

        rafId = window.requestAnimationFrame(step);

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
