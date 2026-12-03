"use client";

import Image from "next/image";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { PointerEvent } from "react";
import { site } from "@/data/site";
import ParticleField from "./ParticleField";

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const pointerX = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const pointerY = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const sceneX = useTransform(pointerX, [-1, 1], [-10, 10]);
  const sceneY = useTransform(pointerY, [-1, 1], [-8, 8]);

  function moveScene(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 2);
    pointerY.set(((event.clientY - bounds.top) / bounds.height - 0.5) * 2);
  }

  function resetScene() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <section className="hero-section" id="home" aria-labelledby="hero-title">
      <ParticleField />
      <div className="hero-vignette" aria-hidden="true" />
      <div className="container hero-layout">
        <div className="hero-copy">
          <p className="hero-greeting"><span className="hero-live-dot" /> OPEN TO OPPORTUNITIES <span className="hero-greeting-rule" /></p>
          <p className="hero-firstname">SASHANK<span>.</span></p>
          <h1 className="hero-name" id="hero-title">REDDY SATHI</h1>
          <p className="hero-role">AI ENGINEER <i>·</i> FULL-STACK DEVELOPER</p>
          <p className="hero-tagline">I design practical AI systems and polished digital products—turning complex ideas into useful experiences people can trust.</p>
          <p className="hero-focus"><span>01</span> ARTIFICIAL INTELLIGENCE <i /> <span>02</span> DIGITAL PRODUCTS</p>
          <div className="hero-actions">
            <a className="btn hero-cta" href="#projects">View Projects</a>
            <a className="btn hero-cta-secondary" href="#contact">Contact Me</a>
            <a className="btn hero-cta-secondary" href={site.resume} target="_blank" rel="noopener noreferrer">View Resume</a>
          </div>
          <p className="hero-scroll-hint"><span /> EXPLORE MY WORK</p>
        </div>
        <motion.div
          className="hero-portrait-scene"
          aria-label={`Portrait of ${site.name}`}
          onPointerMove={moveScene}
          onPointerLeave={resetScene}
          style={{ x: sceneX, y: sceneY }}
        >
          <span className="hero-orbit orbit-back" aria-hidden="true" />
          <span className="hero-orbit orbit-front" aria-hidden="true" />
          <span className="hero-portrait-monogram" aria-hidden="true">S</span>
          <div className="hero-photo-circle">
            <Image src={site.photo} alt={`Portrait of ${site.name}`} fill priority sizes="(max-width: 700px) 72vw, 42vw" />
          </div>
        </motion.div>
        <div className="hero-bottomline"><span>BASED IN {site.city.toUpperCase()}, INDIA</span><span>CURIOUS BY NATURE. BUILDING BY DESIGN.</span></div>
      </div>
    </section>
  );
}
