import React from 'react';
import { motion } from 'framer-motion';
import { Github, ExternalLink } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { PROJECTS } from '../constants';
import '../styles/Projects.css';

const ProjectCard = ({ index, project }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: index * 0.05 }}
            whileHover={{ y: -5 }}
            className="project-card"
        >
            <div className="project-image-container group">
                <img
                    src={project.image}
                    alt={project.title}
                    className="project-image"
                />
                <div className="project-overlay">
                    {project.link && (
                        <a
                            href={project.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="project-link-btn"
                            title="View Repository"
                        >
                            <Github size={20} />
                        </a>
                    )}
                </div>
            </div>

            <div className="project-content">
                <div className="project-meta">
                    <span className="project-date">{project.date}</span>
                </div>
                <h3 className="project-title">{project.title}</h3>
                <p className="project-description">
                    {project.description}
                </p>
                {project.tags && (
                    <div className="project-tags">
                        {project.tags.map((tag, idx) => (
                            <span key={idx} className="project-tag-chip">
                                {tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </motion.div>
    );
};

const Projects = () => {
    return (
        <div className="projects-container">
            <motion.div>
                <p className="sub-title">My Work</p>
                <h2 className="section-title">Projects.</h2>
            </motion.div>

            <div className="projects-intro">
                <p className="intro-text">
                    Following projects showcase my engineering design skills, research implementations, and software development experience. Each project bridges hardware telemetry and advanced data models.
                </p>
            </div>

            <div className="projects-grid">
                {PROJECTS.map((project, index) => (
                    <ProjectCard key={`project-${index}`} index={index} project={project} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Projects, "projects");
