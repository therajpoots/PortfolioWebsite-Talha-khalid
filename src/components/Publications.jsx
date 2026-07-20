import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, ExternalLink, Award, Star, TrendingUp } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { PUBLICATIONS } from '../constants';
import '../styles/Publications.css';

const FeaturedPublicationCard = ({ pub }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="pub-featured-card"
        >
            <div className="pub-featured-glow" />
            <div className="pub-featured-content">
                <div className="pub-featured-top-row">
                    <div className="pub-featured-badge">
                        <Star size={14} />
                        <span>Featured Review Paper</span>
                    </div>
                    <div className="pub-featured-year">{pub.year}</div>
                </div>

                <h3 className="pub-featured-title">{pub.title}</h3>

                <div className="pub-featured-meta-row">
                    <div className="pub-featured-journal">
                        <BookOpen size={18} />
                        <span>{pub.journal}</span>
                    </div>
                    <div className="pub-featured-if">
                        <TrendingUp size={16} />
                        <span className="pub-featured-if-value">IF 42.9</span>
                    </div>
                </div>

                <div className="pub-featured-role">
                    <Award size={14} className="icon-yellow" />
                    <span>{pub.role}</span>
                </div>

                <a
                    href={pub.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pub-featured-link"
                >
                    Read Paper <ExternalLink size={14} />
                </a>
            </div>
        </motion.div>
    );
};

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
                {pub.year && <span className="pub-year">{pub.year}</span>}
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
    const featuredPub = PUBLICATIONS.find(p => p.featured);
    const otherPubs = PUBLICATIONS.filter(p => !p.featured);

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

            {featuredPub && <FeaturedPublicationCard pub={featuredPub} />}

            <div className="pubs-grid">
                {otherPubs.map((pub, index) => (
                    <PublicationCard key={`pub-${index}`} index={index} pub={pub} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Publications, "publications");
