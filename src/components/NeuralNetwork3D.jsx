import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Instances, Instance, Line } from '@react-three/drei';
import * as THREE from 'three';

const NeuralNetwork3D = ({ count = 20, layers = 4 }) => {
    const group = useRef();

    // Generate nodes for layers
    const [nodes, connections] = useMemo(() => {
        const nodesList = [];
        const connectionsList = [];

        const layerDepth = 4; // distance between layers
        const layerWidth = 4;
        const layerHeight = 4;

        // Create Layers
        for (let l = 0; l < layers; l++) {
            const layerNodeCount = l === 0 || l === layers - 1 ? 5 : 8; // Input/Output vs Hidden layers
            const z = (l - layers / 2) * layerDepth;

            for (let i = 0; i < layerNodeCount; i++) {
                const x = (Math.random() - 0.5) * layerWidth;
                const y = (Math.random() - 0.5) * layerHeight;
                nodesList.push({ pos: new THREE.Vector3(x, y, z), layer: l });
            }
        }

        // Connect Layers
        nodesList.forEach((node, i) => {
            const nextLayerNodes = nodesList.filter(n => n.layer === node.layer + 1);
            nextLayerNodes.forEach(nextNode => {
                if (Math.random() > 0.6) { // 40% connection chance
                    connectionsList.push([node.pos, nextNode.pos]);
                }
            });
        });

        return [nodesList, connectionsList];
    }, [layers]);

    useFrame((state) => {
        // Gentle floating animation
        if (group.current) {
            group.current.rotation.y += 0.002;
        }
    });

    return (
        <group ref={group} scale={[0.8, 0.8, 0.8]}>
            {/* Nodes */}
            <Instances range={nodes.length}>
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial color="#64ffda" emissive="#64ffda" emissiveIntensity={2} toneMapped={false} />
                {nodes.map((node, i) => (
                    <Instance key={i} position={node.pos} />
                ))}
            </Instances>

            {/* Connections (Axons) */}
            {connections.map((conn, i) => (
                <Line
                    key={i}
                    points={conn}
                    color="#2a2a3e"
                    opacity={0.3}
                    transparent
                    lineWidth={1}
                />
            ))}
        </group>
    );
};

export default NeuralNetwork3D;
