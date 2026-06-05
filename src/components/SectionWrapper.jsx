import React from 'react';
import { motion } from 'framer-motion';
// Styles are in Global.css (.section-wrapper)

const SectionWrapper = (Component, idName) => {
    return function HOC() {
        const [isMobile, setIsMobile] = React.useState(false);
        React.useEffect(() => {
            const checkMobile = () => setIsMobile(window.innerWidth < 768);
            checkMobile();
            window.addEventListener('resize', checkMobile);
            return () => window.removeEventListener('resize', checkMobile);
        }, []);

        return (
            <motion.section
                initial={isMobile ? { opacity: 0, y: 15 } : { opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: isMobile ? 0.02 : 0.08 }}
                transition={{ duration: 0.45, delay: isMobile ? 0.02 : 0.1 }}
                className="section-wrapper"
                id={idName}
            >
                <Component />
            </motion.section>
        );
    };
};

export default SectionWrapper;
