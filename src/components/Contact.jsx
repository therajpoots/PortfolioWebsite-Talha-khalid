import React, { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Send, Loader2, RefreshCw } from 'lucide-react';
import SectionWrapper from './SectionWrapper';
import { PERSONAL_INFO } from '../constants';
import emailjs from '@emailjs/browser';
import '../styles/Contact.css';

const Contact = () => {
    const formRef = useRef();
    const [form, setForm] = useState({
        name: '',
        email: '',
        message: '',
        captcha: '' // User's answer
    });
    const [loading, setLoading] = useState(false);
    const [captcha, setCaptcha] = useState({ num1: 0, num2: 0 });
    const canvasRef = useRef(null);

    const drawCaptcha = (n1, n2) => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#0b0f12'; // Background
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.font = '18px Arial'; // Smaller font for smaller canvas
            ctx.fillStyle = '#00f2ff'; // Text Color (Neon Cyan)
            ctx.fillText(`${n1} + ${n2} = ?`, 10, 24); // Adjusted position

            // Add some noise lines
            for (let i = 0; i < 3; i++) { // Less noise for smaller area
                ctx.strokeStyle = 'rgba(0, 242, 255, 0.2)';
                ctx.beginPath();
                ctx.moveTo(Math.random() * 150, Math.random() * 50);
                ctx.lineTo(Math.random() * 150, Math.random() * 50);
                ctx.stroke();
            }
        }
    };

    useEffect(() => {
        drawCaptcha(captcha.num1, captcha.num2);
    }, [captcha]);

    // Generate new captcha
    const generateCaptcha = () => {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        setCaptcha({ num1, num2 });
        setForm(prev => ({ ...prev, captcha: '' }));
    };

    useEffect(() => {
        generateCaptcha();
    }, []);

    // Draw captcha whenever numbers change
    useEffect(() => {
        drawCaptcha(captcha.num1, captcha.num2);
    }, [captcha]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm({ ...form, [name]: value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        // CAPTCHA Validation
        if (parseInt(form.captcha) !== captcha.num1 + captcha.num2) {
            alert('Incorrect CAPTCHA. Please try again.');
            setForm(prev => ({ ...prev, captcha: '' }));
            generateCaptcha(); // Change captcha on error
            return;
        }

        setLoading(true);

        // Debug logging
        console.log("Sending Email with:", {
            service: import.meta.env.VITE_EMAILJS_SERVICE_ID,
            template: import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
            key: import.meta.env.VITE_EMAILJS_PUBLIC_KEY
        });

        emailjs.send(
            import.meta.env.VITE_EMAILJS_SERVICE_ID,
            import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
            {
                from_name: form.name,
                to_name: "Rana Talha Khalid",
                from_email: form.email,
                to_email: "talhamailsjsut1@gmail.com",
                message: form.message,
            },
            import.meta.env.VITE_EMAILJS_PUBLIC_KEY
        ).then(() => {
            setLoading(false);
            alert('Message Sent Successfully!');
            setForm({
                name: '',
                email: '',
                message: '',
                captcha: ''
            });
            generateCaptcha();
        }, (error) => {
            setLoading(false);
            console.error("EmailJS Error:", error);
            // Show the actual error to the user for debugging
            alert(`Error: ${error.text || JSON.stringify(error)}`);
            generateCaptcha();
        });
    };

    return (
        <div className="contact-wrapper">
            <motion.div className="contact-form-container">
                <p className="sub-title">Get in touch</p>
                <h3 className="section-title contact-heading">Contact.</h3>

                <form
                    ref={formRef}
                    onSubmit={handleSubmit}
                    className="contact-form"
                >
                    <label className="form-label">
                        <span className="label-text">Your Name</span>
                        <input
                            type="text"
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="What's your name?"
                            className="form-input"
                            required
                        />
                    </label>
                    <label className="form-label">
                        <span className="label-text">Your Email</span>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="What's your email?"
                            className="form-input"
                            required
                        />
                    </label>
                    <label className="form-label">
                        <span className="label-text">Your Message</span>
                        <textarea
                            rows="7"
                            name="message"
                            value={form.message}
                            onChange={handleChange}
                            placeholder="What do you want to say?"
                            className="form-input form-textarea"
                            required
                        />
                    </label>

                    {/* Math CAPTCHA Field */}
                    <div className="captcha-container">
                        <label className="form-label">
                            <span className="label-text">Verify you are human:</span>
                            <div className="captcha-input-wrapper">
                                <canvas ref={canvasRef} width="100" height="35" className="captcha-canvas"></canvas>
                                <input
                                    type="number"
                                    name="captcha"
                                    value={form.captcha}
                                    onChange={handleChange}
                                    placeholder="?"
                                    className="form-input captcha-input"
                                    required
                                />
                                <button type="button" onClick={generateCaptcha} className="refresh-captcha" title="Refresh CAPTCHA">
                                    <RefreshCw size={18} />
                                </button>
                            </div>
                        </label>
                    </div>

                    <button
                        type="submit"
                        className="submit-btn"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="animate-spin" size={20} /> Sending...
                            </>
                        ) : (
                            <>
                                Send Message <Send size={20} />
                            </>
                        )}
                    </button>
                </form>
            </motion.div>

            <motion.div className="contact-info-container">
                <div className="info-card">
                    <div className="info-icon-wrapper">
                        <MapPin size={24} />
                    </div>
                    <div>
                        <h4 className="info-title">Location</h4>
                        <p className="info-text">
                            {PERSONAL_INFO.location}
                        </p>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default SectionWrapper(Contact, "contact");
