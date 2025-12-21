import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, ExternalLink, Award } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { PUBLICATIONS } from '../constants';
import '../styles/Publications.css';

const PublicationCard = ({ index, pub }) => {
    return (
        <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="pub-card group"
        >
            <div className="pub-header">
                <div className="pub-journal-info">
                    <BookOpen size={20} />
                    <span className="pub-journal-name">{pub.journal}</span>
                </div>
                <div className="pub-impact">
                    {pub.impact}
                </div>
            </div>

            <h3 className="pub-title">
                {pub.title}
            </h3>

            <div className="pub-meta">
                <span className="pub-role">
                    <Award size={14} className="icon-yellow" />
                    {pub.role}
                </span>
            </div>

            <a
                href={pub.link}
                target="_blank"
                rel="noopener noreferrer"
                className="pub-link"
            >
                Read Paper <ExternalLink size={14} />
            </a>
        </motion.div>
    );
};

const Publications = () => {
    return (
        <div className="publications-container">
            <motion.div>
                <p className="sub-title">Research</p>
                <h2 className="section-title">Publications.</h2>
            </motion.div>

            <div className="pubs-intro">
                <motion.p
                    className="intro-text"
                >
                    A collection of my research work published in high-impact journals, focusing on Smart Biomaterials, Biosensors, and Healthcare Technology.
                </motion.p>
            </div>

            <div className="pubs-grid">
                {PUBLICATIONS.map((pub, index) => (
                    <PublicationCard key={`pub-${index}`} index={index} pub={pub} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Publications, "publications");
