import React from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, Users, ChevronRight } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { SUPERVISED_PROJECTS } from '../constants';
import '../styles/SupervisedProjects.css';

const SupervisedProjectCard = ({ index, project }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: index * 0.08 }}
            className="supervised-card"
        >
            <div className="supervised-card-number">
                {String(index + 1).padStart(2, '0')}
            </div>
            <div className="supervised-card-content">
                <h3 className="supervised-card-title">{project.title}</h3>
                <p className="supervised-card-desc">{project.description}</p>
                {project.tags && (
                    <div className="supervised-card-tags">
                        {project.tags.map((tag, idx) => (
                            <span key={idx} className="supervised-tag-chip">
                                {tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </motion.div>
    );
};

const SupervisedProjects = () => {
    return (
        <div className="supervised-container">
            <motion.div>
                <p className="sub-title">Mentorship</p>
                <h2 className="section-title">Student Projects Supervised.</h2>
            </motion.div>

            <div className="supervised-intro">
                <motion.p className="intro-text">
                    As a Lab Engineer, I supervise undergraduate capstone and research projects spanning AI-driven diagnostics, wearable biosensors, and intelligent healthcare systems.
                </motion.p>
            </div>

            <div className="supervised-header-badge">
                <GraduationCap size={20} />
                <span>{SUPERVISED_PROJECTS.length} Active Projects</span>
                <Users size={18} />
            </div>

            <div className="supervised-grid">
                {SUPERVISED_PROJECTS.map((project, index) => (
                    <SupervisedProjectCard
                        key={`supervised-${index}`}
                        index={index}
                        project={project}
                    />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(SupervisedProjects, "supervised");
