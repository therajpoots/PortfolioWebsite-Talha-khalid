import React from 'react';
import { Float, Image } from '@react-three/drei';

const FloatingIcon = ({ img, position, label, scale = 1, ...props }) => {
    return (
        <Float speed={1.5} rotationIntensity={0.5} floatIntensity={1} {...props}>
            <group position={position}>
                <Image
                    url={img}
                    scale={[scale, scale, 1]}
                    transparent
                    opacity={0.9}
                />
                {/* Optional: Add text label below image if needed, but "usable assets" implies the image speaks for itself.
                     Let's keep it clean for now as per "actual assets" request. */}
            </group>
        </Float>
    )
}

const FloatingIcons = () => {
    // Icons/Images to display
    const items = [
        // Using existing reliable assets
        { img: "/eeg.jpg", pos: [-3, 2, -1], scale: 1.5 },
        { img: "/robot.jpg", pos: [3, -1, -2], scale: 1.5 },
        { img: "/cancer.jpg", pos: [-2, -3, -1], scale: 1.5 },
        { img: "/cb.jpg", pos: [2, 3, -2], scale: 1.5 },
    ];

    return (
        <group>
            {items.map((item, i) => (
                <FloatingIcon
                    key={i}
                    position={item.pos}
                    img={item.img}
                    scale={item.scale}
                />
            ))}
        </group>
    );
};

export default FloatingIcons;
