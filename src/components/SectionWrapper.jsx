import React from 'react';
import { motion } from 'framer-motion';
// Styles are in Global.css (.section-wrapper)

const SectionWrapper = (Component, idName) => {
    return function HOC() {
        return (
            <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="section-wrapper"
                id={idName}
            >
                <Component />
            </motion.section>
        );
    };
};

export default SectionWrapper;
