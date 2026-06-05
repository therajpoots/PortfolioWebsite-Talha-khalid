import React from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { ABOUT } from '../constants';
import '../styles/About.css';

const About = () => {
    return (
        <div className="about-container">
            <motion.div>
                <p className="sub-title">Introduction</p>
                <h2 className="section-title">Overview.</h2>
            </motion.div>

            <motion.p
                className="about-text"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
            >
                {ABOUT.text}
            </motion.p>

            {/* Stats */}
            <div className="stats-container">
                {ABOUT.stats.map((stat, index) => (
                    <motion.div 
                        key={index} 
                        className="stat-item"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: index * 0.1, duration: 0.5 }}
                    >
                        <span className="stat-number">{stat.value}</span>
                        <span className="stat-label">{stat.label}</span>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(About, "about");
