import React, { useRef, useState, useEffect } from 'react';
import { useScroll, useTransform, motion } from 'framer-motion';
import { Github, Activity, Award, Cpu, Shield, Database, ChevronLeft, ChevronRight } from 'lucide-react';
import '../styles/Highlights.css';

const Highlights = () => {
    const sectionRef = useRef(null);
    const [isMobile, setIsMobile] = useState(false);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start start", "end end"]
    });

    const x = useTransform(scrollYProgress, [0, 1], ['0%', '-80%']);

    const stickyWrapperRef = useRef(null);

    // Carousel state for Biosignal Simulator waveforms
    const biosimImages = [
        { src: '/biosim.jpg', title: 'Library Banner', desc: 'Open-source Python library for synthetic physiological signals' },
        { src: '/02_ecg_rhythms.png', title: 'ECG Rhythms', desc: 'Simulated normal sinus rhythm vs arrhythmias' },
        { src: '/04_eeg_states.png', title: 'EEG States', desc: 'Brain activity waves (alpha, beta, delta, theta)' },
        { src: '/05_eeg_multichannel.png', title: 'Multichannel EEG', desc: 'Simultaneous 8-channel EEG generation with noise' },
        { src: '/06_emg_pathologies.png', title: 'EMG Pathology', desc: 'Electromyography muscle response modeling' },
        { src: '/14_metrics_dashboard.png', title: 'Metrics Dashboard', desc: 'Statistical validation and correlation analysis' },
        { src: '/15_wearable_artifacts.png', title: 'Wearable Artifacts', desc: 'Motion artifacts and baseline wander simulation' },
        { src: '/17_architecture.png', title: 'Architecture', desc: 'Pipeline framework layout of the Biosim library' },
        { src: '/eda_waveform.png', title: 'EDA Waveforms', desc: 'Electrodermal activity galvanic skin response' },
    ];
    const [biosimIndex, setBiosimIndex] = useState(0);
    const nextBiosim = () => setBiosimIndex((p) => (p + 1) % biosimImages.length);
    const prevBiosim = () => setBiosimIndex((p) => (p - 1 + biosimImages.length) % biosimImages.length);

    // Detect mobile vs desktop
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 1024);
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // High-performance DOM scroll pinning Polyfill (Sticky emulation)
    useEffect(() => {
        if (isMobile) return;

        const updatePin = () => {
            const el = stickyWrapperRef.current;
            const sec = sectionRef.current;
            if (!el || !sec) return;

            const rect = sec.getBoundingClientRect();
            const vh = window.innerHeight;

            if (rect.top > 0) {
                // Above the scroll zone: Absolute at top
                el.style.position = 'absolute';
                el.style.top = '0px';
                el.style.bottom = 'auto';
            } else if (rect.bottom < vh) {
                // Below the scroll zone: Absolute at bottom of container
                el.style.position = 'absolute';
                el.style.top = 'auto';
                el.style.bottom = '0px';
            } else {
                // Inside scroll zone: Fixed lock to screen
                el.style.position = 'fixed';
                el.style.top = '0px';
                el.style.bottom = 'auto';
            }
        };

        window.addEventListener('scroll', updatePin, { passive: true });
        window.addEventListener('resize', updatePin);
        updatePin(); // initial run

        return () => {
            window.removeEventListener('scroll', updatePin);
            window.removeEventListener('resize', updatePin);
        };
    }, [isMobile]);

    // ─── MOBILE RENDER ───────────────────────────────────────────────────────────
    if (isMobile) {
        return (
            <section id="highlights" className="highlights-section mobile-mode">
                <div className="highlights-header container">
                    <span className="sub-title text-gradient">HIGHLIGHTS</span>
                    <h2 className="section-title">Core Research &amp; AI Portfolios</h2>
                    <p className="section-desc">Swipe horizontally to explore featured systems.</p>
                </div>

                <div className="highlights-mobile-scroller">
                    {/* PANEL 0: Conformal Fusion */}
                    <div className="highlight-panel-card">
                        <div className="panel-content-wrap">
                            <span className="panel-badge">EEG Information Fusion</span>
                            <h3>Conformal Fusion for Robust BCI</h3>
                            <p className="panel-text">
                                GeoFlowNet architecture integrating heterogeneous EEG signals through spherical spline interpolation, encoding subject-specific covariance on the Riemannian manifold, and generating HyperSPDNet weights via a Riemannian Hypernetwork. Wrapped by a geodesic conformal predictor.
                            </p>
                            <div className="tech-tags">
                                <span>Riemannian Geometry</span>
                                <span>Hypernetworks</span>
                                <span>Conformal Prediction</span>
                            </div>
                            <div className="panel-image-showcase">
                                <img src="/eeg-proj.png" alt="Conformal Fusion EEG" className="highlight-main-img fit-contain" />
                            </div>
                            <div className="panel-buttons">
                                <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                    <Github size={18} /> View GitHub Code
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 1: Biosignal Simulator */}
                    <div className="highlight-panel-card">
                        <div className="panel-content-wrap">
                            <span className="panel-badge">Featured Library</span>
                            <h3>Biosignal Simulator</h3>
                            <p className="panel-text">
                                An open-source Python library for generating highly realistic synthetic physiological signals (ECG, EEG, EMG, PPG, EDA). Fully configurable noise models, baseline drift, motion artifacts, and multichannel exports.
                            </p>
                            <div className="tech-tags">
                                <span>Python</span>
                                <span>Signal Processing</span>
                                <span>NumPy &amp; SciPy</span>
                            </div>
                            <div className="panel-image-showcase">
                                <img src={biosimImages[biosimIndex].src} alt="Biosim showcase" className="highlight-main-img" />
                                <div className="carousel-info">
                                    <span className="carousel-title">{biosimImages[biosimIndex].title}</span>
                                    <p className="carousel-desc">{biosimImages[biosimIndex].desc}</p>
                                </div>
                                <div className="carousel-actions">
                                    <button onClick={prevBiosim} className="carousel-btn"><ChevronLeft size={18} /></button>
                                    <span className="carousel-counter">{biosimIndex + 1} / {biosimImages.length}</span>
                                    <button onClick={nextBiosim} className="carousel-btn"><ChevronRight size={18} /></button>
                                </div>
                            </div>
                            <div className="panel-buttons">
                                <a href="https://github.com/therajpoots/Biosim" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                    <Github size={18} /> View GitHub Code
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 2: MedArgue */}
                    <div className="highlight-panel-card">
                        <div className="panel-content-wrap">
                            <span className="panel-badge">Clinical AI Systems</span>
                            <h3>MedArgue: Adversarial CDSS</h3>
                            <p className="panel-text">
                                A 15-node adversarial multi-agent debate pipeline utilizing DeepSeek-V3/R1 for advanced differential diagnosis. Integrated with an Android Kotlin companion app, a local SQLite database, and a 5-category MCP server.
                            </p>
                            <div className="tech-tags">
                                <span>Multi-Agent AI</span>
                                <span>DeepSeek</span>
                                <span>Kotlin</span>
                                <span>MCP Server</span>
                            </div>
                            <div className="panel-image-showcase">
                                <img src="/medargue.png" alt="MedArgue mockup" className="highlight-main-img fit-contain" />
                            </div>
                            <div className="panel-buttons">
                                <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                                    <Github size={18} /> Source Repository
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 3: Cardiac Age Estimation */}
                    <div className="highlight-panel-card">
                        <div className="panel-content-wrap">
                            <span className="panel-badge">Explainable Deep Learning</span>
                            <h3>ECG Cardiac Age Estimation</h3>
                            <p className="panel-text">
                                ResNet-based deep learning framework estimating biological cardiac age from 12-lead ECG signals. Features Grad-CAM heatmaps and Integrated Gradients for Explainable AI visualizations.
                            </p>
                            <div className="tech-tags">
                                <span>ResNet</span>
                                <span>PyTorch</span>
                                <span>Explainable AI</span>
                                <span>Grad-CAM</span>
                            </div>
                            <div className="panel-image-showcase">
                                <div className="scanner-frame">
                                    <img src="/cardiac-age.png" alt="ECG Cardiac Age" className="highlight-main-img" />
                                    <div className="scanner-line"></div>
                                </div>
                            </div>
                            <div className="panel-buttons">
                                <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                                    <Github size={18} /> View Pipeline
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 4: UPEC Device */}
                    <div className="highlight-panel-card">
                        <div className="panel-content-wrap">
                            <span className="panel-badge">Hardware &amp; Edge AI</span>
                            <h3>UPEC Portable Card Diagnostics</h3>
                            <p className="panel-text">
                                A multi-modal handheld clinical acquisition device capturing simultaneous ECG, PCG, and PPG signals. Powered by an on-device hybrid LSTM-CNN network achieving &gt;97% AUC for real-time arrhythmia alerts.
                            </p>
                            <div className="tech-tags">
                                <span>STM32</span>
                                <span>LSTM-CNN</span>
                                <span>ECG/PCG/PPG Sensors</span>
                                <span>Edge AI</span>
                            </div>
                            <div className="panel-image-showcase">
                                <img src="/ucpe.jpg" alt="UPEC Device" className="highlight-main-img" />
                            </div>
                            <div className="panel-buttons">
                                <a href="https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                    <Github size={18} /> View GitHub Code
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    // ─── DESKTOP RENDER ──────────────────────────────────────────────────────────
    // A relative container of height 300vh creates the scrolling range.
    // The sticky wrapper sits at top:0 and remains fixed inside the viewport
    // while the track translates horizontally based on scrollYProgress.
    return (
        <div ref={sectionRef} id="highlights" className="highlights-scroll-container">
            <div ref={stickyWrapperRef} className="highlights-sticky-wrapper">
                {/* Header overlay */}
                <div className="highlights-header desktop-header">
                    <span className="sub-title text-gradient">HIGHLIGHTS</span>
                    <h2 className="section-title">Core Research &amp; AI Portfolios</h2>
                    <p className="section-desc">Scroll to navigate horizontally through featured systems.</p>
                </div>

                {/* Horizontally animated track */}
                <motion.div style={{ x }} className="highlights-track">

                    {/* PANEL 0: Conformal Fusion */}
                    <div className="highlight-panel">
                        <div className="panel-grid">
                            <div className="panel-info-col">
                                <div className="badge-container">
                                    <span className="panel-badge">EEG Information Fusion</span>
                                </div>
                                <h3>Conformal Fusion for Robust BCI</h3>
                                <p className="panel-text">
                                    GeoFlowNet — a multi-source information fusion architecture integrating heterogeneous EEG signals through spherical spline interpolation to a unified montage, encoding subject-specific resting-state covariance as a Fréchet-mean physiological fingerprint on the Riemannian manifold, and dynamically generating HyperSPDNet weights via a Subject-Conditioned Riemannian Hypernetwork.
                                </p>
                                <div className="highlights-feature-points">
                                    <div className="feature-item">
                                        <Cpu size={18} className="feature-icon" />
                                        <span>Achieves 93.4% ± 3.2% leave-one-subject-out accuracy</span>
                                    </div>
                                    <div className="feature-item">
                                        <Activity size={18} className="feature-icon" />
                                        <span>Geodesic conformal predictor with formal coverage guarantees</span>
                                    </div>
                                    <div className="feature-item">
                                        <Database size={18} className="feature-icon" />
                                        <span>Tested across 27 subjects and three datasets (3- to 64-channel)</span>
                                    </div>
                                </div>
                                <div className="tech-tags">
                                    <span>Information Fusion</span>
                                    <span>Riemannian Geometry</span>
                                    <span>Hypernetworks</span>
                                    <span>Conformal Prediction</span>
                                </div>
                                <div className="panel-buttons">
                                    <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                        <Github size={18} /> View GitHub Code
                                    </a>
                                </div>
                            </div>
                            <div className="panel-visual-col">
                                <div className="visual-card-wrapper img-container-glass">
                                    <img src="/eeg-proj.png" alt="Conformal Fusion EEG" className="showcase-cover-img" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 1: Biosignal Simulator */}
                    <div className="highlight-panel">
                        <div className="panel-grid">
                            <div className="panel-info-col">
                                <div className="badge-container">
                                    <span className="panel-badge">Featured Library</span>
                                </div>
                                <h3>Biosignal Simulator</h3>
                                <p className="panel-text">
                                    An open-source Python library for generating highly realistic synthetic physiological signals. It generates ECG, EEG, EMG, PPG, and EDA signals with fully configurable sampling rates, baseline drift, motion artifacts, and physiological noise models. Used by researchers to benchmark signal processing models.
                                </p>
                                <div className="highlights-feature-points">
                                    <div className="feature-item">
                                        <Activity size={18} className="feature-icon" />
                                        <span>Multi-channel diagnostic export (CSV, EDF, H5)</span>
                                    </div>
                                    <div className="feature-item">
                                        <Cpu size={18} className="feature-icon" />
                                        <span>Configurable baseline wander and powerline interference</span>
                                    </div>
                                    <div className="feature-item">
                                        <Award size={18} className="feature-icon" />
                                        <span>Validated against standard physiological databases</span>
                                    </div>
                                </div>
                                <div className="tech-tags">
                                    <span>Python</span>
                                    <span>Signal Processing</span>
                                    <span>SciPy &amp; NumPy</span>
                                    <span>PhysioNet Validation</span>
                                </div>
                                <div className="panel-buttons">
                                    <a href="https://github.com/therajpoots/Biosim" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                        <Github size={18} /> View GitHub Code
                                    </a>
                                </div>
                            </div>
                            <div className="panel-visual-col">
                                <div className="visual-card-wrapper">
                                    <div className="carousel-wrapper">
                                        <div className="carousel-main">
                                            <img src={biosimImages[biosimIndex].src} alt="Biosignal waveforms" className="carousel-img" />
                                            <div className="carousel-caption">
                                                <h4>{biosimImages[biosimIndex].title}</h4>
                                                <p>{biosimImages[biosimIndex].desc}</p>
                                            </div>
                                        </div>
                                        <div className="carousel-controls">
                                            <button onClick={prevBiosim} className="carousel-arrow"><ChevronLeft size={20} /></button>
                                            <div className="carousel-dots">
                                                {biosimImages.map((_, idx) => (
                                                    <span
                                                        key={idx}
                                                        onClick={() => setBiosimIndex(idx)}
                                                        className={`carousel-dot ${biosimIndex === idx ? 'active' : ''}`}
                                                    />
                                                ))}
                                            </div>
                                            <button onClick={nextBiosim} className="carousel-arrow"><ChevronRight size={20} /></button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 2: MedArgue */}
                    <div className="highlight-panel">
                        <div className="panel-grid">
                            <div className="panel-info-col">
                                <div className="badge-container">
                                    <span className="panel-badge">Clinical AI Systems</span>
                                </div>
                                <h3>MedArgue: Adversarial CDSS</h3>
                                <p className="panel-text">
                                    A clinical decision-support system utilizing a 15-node adversarial multi-agent debate pipeline powered by DeepSeek-V3/R1. Agents argue differentials, query clinical endpoints via custom MCP servers, verify PHI compliance boundaries, and output structured medical evaluations.
                                </p>
                                <div className="highlights-feature-points">
                                    <div className="feature-item">
                                        <Database size={18} className="feature-icon" />
                                        <span>Local SQLite database logs with custom android hooks</span>
                                    </div>
                                    <div className="feature-item">
                                        <Shield size={18} className="feature-icon" />
                                        <span>PHI verification layers keeping sensitive data local</span>
                                    </div>
                                    <div className="feature-item">
                                        <Cpu size={18} className="feature-icon" />
                                        <span>Kotlin Android companion application</span>
                                    </div>
                                </div>
                                <div className="tech-tags">
                                    <span>Multi-Agent AI</span>
                                    <span>DeepSeek-R1</span>
                                    <span>Kotlin / SQLite</span>
                                    <span>MCP Architecture</span>
                                </div>
                                <div className="panel-buttons">
                                    <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                                        <Github size={18} /> Source Repository
                                    </a>
                                </div>
                            </div>
                            <div className="panel-visual-col">
                                <div className="visual-card-wrapper img-container-glass">
                                    <img src="/medargue.png" alt="MedArgue system display" className="showcase-cover-img" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 3: Cardiac Age Estimation */}
                    <div className="highlight-panel">
                        <div className="panel-grid">
                            <div className="panel-info-col">
                                <div className="badge-container">
                                    <span className="panel-badge">Explainable Deep Learning</span>
                                </div>
                                <h3>ECG Cardiac Age Estimation</h3>
                                <p className="panel-text">
                                    A Deep Learning framework employing modified ResNet models to estimate biological cardiac age from 12-lead electrocardiograms (ECGs). It flags discrepancy between chronological age and biological age as a predictor for subclinical cardiovascular risks.
                                </p>
                                <div className="highlights-feature-points">
                                    <div className="feature-item">
                                        <Activity size={18} className="feature-icon" />
                                        <span>ResNet-34 architecture modified for 1D signals</span>
                                    </div>
                                    <div className="feature-item">
                                        <Shield size={18} className="feature-icon" />
                                        <span>Integrated Gradients explainability mapping model weights</span>
                                    </div>
                                    <div className="feature-item">
                                        <Award size={18} className="feature-icon" />
                                        <span>Grad-CAM visualizer identifying critical P/Q/R/S/T regions</span>
                                    </div>
                                </div>
                                <div className="tech-tags">
                                    <span>ResNet</span>
                                    <span>PyTorch</span>
                                    <span>Explainable AI</span>
                                    <span>Grad-CAM</span>
                                </div>
                                <div className="panel-buttons">
                                    <a href="https://github.com/therajpoots" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                                        <Github size={18} /> View Pipeline
                                    </a>
                                </div>
                            </div>
                            <div className="panel-visual-col">
                                <div className="visual-card-wrapper scanner-frame">
                                    <img src="/cardiac-age.png" alt="Cardiac Age Grad-CAM analysis" className="showcase-cover-img" />
                                    <div className="scanner-line"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* PANEL 4: UPEC Device */}
                    <div className="highlight-panel">
                        <div className="panel-grid">
                            <div className="panel-info-col">
                                <div className="badge-container">
                                    <span className="panel-badge">Hardware &amp; Edge AI</span>
                                </div>
                                <h3>UPEC Portable Cardiac Diagnostics</h3>
                                <p className="panel-text">
                                    Our capstone project (Final Year Project). A portable handheld multi-modal clinical diagnostic unit capturing simultaneous ECG, PPG, and acoustic cardiopulmonary signals. Connects to custom hardware and processes signals locally on device.
                                </p>
                                <div className="highlights-feature-points">
                                    <div className="feature-item">
                                        <Activity size={18} className="feature-icon" />
                                        <span>Simultaneous triple signal acquisition system</span>
                                    </div>
                                    <div className="feature-item">
                                        <Cpu size={18} className="feature-icon" />
                                        <span>On-device Hybrid CNN-LSTM network classification</span>
                                    </div>
                                    <div className="feature-item">
                                        <Award size={18} className="feature-icon" />
                                        <span>ARRHYTHMIA detection AUC &gt;97% accuracy</span>
                                    </div>
                                </div>
                                <div className="tech-tags">
                                    <span>STM32 &amp; Sensors</span>
                                    <span>CNN-LSTM Classifier</span>
                                    <span>Multimodal Fusion</span>
                                    <span>Embedded C</span>
                                </div>
                                <div className="panel-buttons">
                                    <a href="https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics" target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                                        <Github size={18} /> View GitHub Code
                                    </a>
                                </div>
                            </div>
                            <div className="panel-visual-col">
                                <div className="visual-card-wrapper img-container-glass">
                                    <img src="/ucpe.jpg" alt="UPEC Hardware Device" className="showcase-cover-img" />
                                </div>
                            </div>
                        </div>
                    </div>

                </motion.div>{/* end highlights-track */}
            </div>
        </div>
    );
};

export default Highlights;
