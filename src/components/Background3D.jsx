import React from 'react';
import Spline from '@splinetool/react-spline';
import '../styles/Background3D.css';

const Background3D = () => {
    return (
        <div className="canvas-wrapper">
            <div className="spline-overlay"></div>
            {/* Brain Scene as Global Background */}
            <Spline scene="https://prod.spline.design/mHjaE1C0OKZQQQsL/scene.splinecode" />
        </div>
    );
};

export default Background3D;
