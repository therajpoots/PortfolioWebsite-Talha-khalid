import React from 'react';
import { motion } from 'framer-motion';
import { PERSONAL_INFO } from '../constants';
import { Download, Linkedin, Mail, Globe, GraduationCap, Github } from 'lucide-react';
import '../styles/Hero.css';

const Hero = () => {
    return (
        <section className="hero-section">
            <div className="spline-hero-bg">
                {/* Spline moved to Background3D for global persistence */}
            </div>
            <div className="container hero-container">
                {/* Text Content */}
                <div className="hero-content">
                    <motion.div
                        initial={{ opacity: 0, x: -50 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8 }}
                    >
                        <h1 className="hero-title text-gradient">
                            {PERSONAL_INFO.name}
                        </h1>
                        <h2 className="hero-subtitle">
                            {PERSONAL_INFO.role}
                        </h2>
                        <p className="hero-description">
                            {PERSONAL_INFO.description}
                        </p>

                        <div className="hero-buttons">
                            <a
                                href="/Rana_Talha_Khalid_CV__.pdf"
                                target="_blank"
                                className="btn btn-primary"
                            >
                                <Download size={20} />
                                Download CV
                            </a>
                            <a
                                href="#contact"
                                className="btn btn-outline"
                            >
                                Contact Me
                            </a>

                            <div className="hero-socials">
                                <a href={PERSONAL_INFO.social.linkedin} target="_blank" rel="noopener noreferrer" title="LinkedIn">
                                    <Linkedin className="social-icon" />
                                </a>
                                <a href={PERSONAL_INFO.social.github} target="_blank" rel="noopener noreferrer" title="GitHub">
                                    <Github className="social-icon" />
                                </a>
                                <a href={PERSONAL_INFO.social.researchgate} target="_blank" rel="noopener noreferrer" title="ResearchGate">
                                    <Globe className="social-icon" />
                                </a>
                                <a href={PERSONAL_INFO.social.googleScholar} target="_blank" rel="noopener noreferrer" title="Google Scholar">
                                    <GraduationCap className="social-icon" />
                                </a>
                                {/* Email removed for security */}
                            </div>
                        </div>
                    </motion.div>
                </div>

                {/* 3D Model Placeholder */}
                <div className="hero-image-container">
                    <div className="hero-blob"></div>
                    <img
                        src="/pfp.png"
                        alt={PERSONAL_INFO.name}
                        className="hero-profile-img"
                    />
                </div>
            </div>

            {/* Scroll Indicator */}
            <div className="scroll-indicator">
                <a href="#about">
                    <div className="mouse">
                        <motion.div
                            animate={{
                                y: [0, 24, 0],
                            }}
                            transition={{
                                duration: 1.5,
                                repeat: Infinity,
                                repeatType: "loop",
                            }}
                            className="wheel"
                        />
                    </div>
                </a>
            </div>
        </section>
    );
};

export default Hero;
