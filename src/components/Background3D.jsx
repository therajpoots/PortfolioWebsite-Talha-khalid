import React, { useState, useEffect, useRef, Suspense } from 'react';
import '../styles/Background3D.css';

// Lazy load Spline to prevent blocking initial load
const Spline = React.lazy(() => import('@splinetool/react-spline'));

const Background3D = () => {
    const [isDesktop, setIsDesktop] = useState(false);
    const canvasRef = useRef(null);

    // Detect screen width for responsive rendering
    useEffect(() => {
        const checkDevice = () => {
            setIsDesktop(window.innerWidth >= 768);
        };
        checkDevice();
        window.addEventListener('resize', checkDevice);
        return () => window.removeEventListener('resize', checkDevice);
    }, []);

    // High-performance canvas particle network animation for mobile/fallback
    useEffect(() => {
        if (isDesktop) return; // Only run canvas particle simulation on mobile/fallback

        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        let animationFrameId;

        // Set dimensions
        const setSize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        setSize();
        window.addEventListener('resize', setSize);

        // Particle class
        class Particle {
            constructor() {
                this.x = Math.random() * canvas.width;
                this.y = Math.random() * canvas.height;
                this.vx = (Math.random() - 0.5) * 0.4;
                this.vy = (Math.random() - 0.5) * 0.4;
                this.radius = Math.random() * 1.5 + 1;
            }

            update() {
                this.x += this.vx;
                this.y += this.vy;

                // Bounce boundaries
                if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
                if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
            }

            draw() {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(0, 242, 255, 0.4)';
                ctx.fill();
            }
        }

        // Initialize particles
        const particlesCount = Math.min(40, Math.floor((canvas.width * canvas.height) / 18000));
        const particles = Array.from({ length: particlesCount }, () => new Particle());

        // Draw connections
        const drawLines = () => {
            const maxDistance = 120;
            for (let i = 0; i < particles.length; i++) {
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[i].x - particles[j].x;
                    const dy = particles[i].y - particles[j].y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < maxDistance) {
                        const alpha = (1 - dist / maxDistance) * 0.15;
                        ctx.beginPath();
                        ctx.moveTo(particles[i].x, particles[i].y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        ctx.strokeStyle = `rgba(0, 242, 255, ${alpha})`;
                        ctx.lineWidth = 0.8;
                        ctx.stroke();
                    }
                }
            }
        };

        // Animation Loop
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            // Draw background radial glow
            const gradient = ctx.createRadialGradient(
                canvas.width / 2, canvas.height / 2, 10,
                canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height)
            );
            gradient.addColorStop(0, '#040810');
            gradient.addColorStop(1, '#000000');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Update & Draw particles
            particles.forEach(p => {
                p.update();
                p.draw();
            });

            drawLines();
            animationFrameId = requestAnimationFrame(animate);
        };

        animate();

        return () => {
            window.removeEventListener('resize', setSize);
            cancelAnimationFrame(animationFrameId);
        };
    }, [isDesktop]);

    return (
        <div className="canvas-wrapper">
            <div className="spline-overlay"></div>
            {isDesktop ? (
                // Desktop: Lazy load Spline 3D Brain model
                <Suspense fallback={<div className="spline-loading-placeholder"><div className="spinner"></div></div>}>
                    <Spline scene="https://prod.spline.design/mHjaE1C0OKZQQQsL/scene.splinecode" />
                </Suspense>
            ) : (
                // Mobile: High-performance 2D canvas particle network
                <canvas ref={canvasRef} className="fallback-canvas" />
            )}
        </div>
    );
};

export default Background3D;
