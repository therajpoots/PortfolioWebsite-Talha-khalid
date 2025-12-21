import React from 'react';
import { motion } from 'framer-motion';
import { Github } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { PROJECTS } from '../constants';
import '../styles/Projects.css';

const ProjectCard = ({ index, project }) => {
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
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
                            title="View Code/Project"
                        >
                            <Github size={24} />
                        </a>
                    )}
                </div>
            </div>

            <div className="project-content">
                <h3 className="project-title">{project.title}</h3>
                <p className="project-date">{project.date}</p>
                <p className="project-description">
                    {project.description}
                </p>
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
                <motion.p
                    className="intro-text"
                >
                    Following projects showcases my skills and experience through real-world examples of my work. Each project is briefly described with links to code repositories and live demos in it.
                </motion.p>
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
