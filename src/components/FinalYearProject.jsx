import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import '../styles/FinalYearProject.css';

// Lazy load Spline model
const Spline = React.lazy(() => import('@splinetool/react-spline'));

const FinalYearProject = () => {
    const [isDesktop, setIsDesktop] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const sectionRef = useRef(null);

    // Detect device screen size
    useEffect(() => {
        const checkDevice = () => {
            setIsDesktop(window.innerWidth >= 768);
        };
        checkDevice();
        window.addEventListener('resize', checkDevice);
        return () => window.removeEventListener('resize', checkDevice);
    }, []);

    // Intersection observer to only render 3D canvas when visible in viewport
    useEffect(() => {
        if (!isDesktop) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                setIsInView(entry.isIntersecting);
            },
            {
                root: null,
                rootMargin: '100px', // Start loading slightly before it enters the viewport
                threshold: 0.05
            }
        );

        if (sectionRef.current) {
            observer.observe(sectionRef.current);
        }

        return () => {
            if (sectionRef.current) {
                observer.unobserve(sectionRef.current);
            }
        };
    }, [isDesktop]);

    return (
        <div className="fyp-container" ref={sectionRef}>
            <motion.div>
                <p className="sub-title">Featured Work</p>
                <h2 className="section-title">UPEC: A Multi-Modal AI-Powered Device</h2>
            </motion.div>

            <div className="spline-wrapper">
                {isDesktop && isInView ? (
                    // Load heavy 3D model only on desktop and when visible in view
                    <Suspense fallback={<div className="spline-loader"><div className="spinner"></div></div>}>
                        <Spline scene="https://prod.spline.design/DXtpGh7FgeCGieD9/scene.splinecode" />
                    </Suspense>
                ) : (
                    // Static high-fidelity fallback image on mobile or when out of view
                    <img 
                        src="/ucpe.jpg" 
                        alt="UPEC clinical hardware device mockup" 
                        className="fyp-fallback-image" 
                    />
                )}
            </div>

            <motion.div
                className="fyp-details"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
            >
                <p className="fyp-description">
                    Developed a compact handheld device capturing echocardiograms, phonocardiograms, and respiratory auscultations to classify disease using a Hybrid LSTM-CNN network (AUC &gt;97%) for early cardiopulmonary disease detection and real-time arrhythmia alerts.
                </p>
            </motion.div>
        </div>
    );
};

export default SectionWrapper(FinalYearProject, "fyp");
