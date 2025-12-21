import React from 'react';
import Spline from '@splinetool/react-spline';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import '../styles/FinalYearProject.css';

const FinalYearProject = () => {
    return (
        <div className="fyp-container">
            <motion.div>
                <p className="sub-title">Featured Work</p>
                <h2 className="section-title">UPEC: A Multi-Modal AI-Powered Device</h2>
            </motion.div>

            <div className="spline-wrapper">
                <Spline scene="https://prod.spline.design/DXtpGh7FgeCGieD9/scene.splinecode" />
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
