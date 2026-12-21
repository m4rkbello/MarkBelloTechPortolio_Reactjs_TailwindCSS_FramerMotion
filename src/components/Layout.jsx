import { useState, useEffect } from 'react';
import { motion, MotionConfig, useScroll, useSpring } from 'framer-motion';
import Header from './Header';
import Sidebar from './Sidebar';
import Footer from './Footer';
import CursorGlow from './CursorGlow';
import ChatBot from './ChatBot'; // ← ADDED (edit 1)
import { NAV_LINKS } from '../constant/navLinks';

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('about');

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    restDelta: 0.001,
  });

  // Scroll-spy: observer for normal sections + bottom-of-page check so the
  // short last section ("contact") can become active.
  useEffect(() => {
    const sections = NAV_LINKS.map((l) => document.getElementById(l.id)).filter(Boolean);
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    sections.forEach((s) => observer.observe(s));

    const onScroll = () => {
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) setActiveSection(NAV_LINKS[NAV_LINKS.length - 1].id);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Lock body scroll + close on Escape while the mobile sidebar is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e) => e.key === 'Escape' && setSidebarOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [sidebarOpen]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-black text-white flex flex-col relative overflow-x-clip bg-subtle-grid">
        <CursorGlow />

        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 w-[36rem] max-w-[90vw] h-72 rounded-full bg-[#00FF00]/[0.07] blur-[120px]"
        />

        <motion.div
          style={{ scaleX }}
          className="fixed top-0 left-0 right-0 h-[2px] bg-[#00FF00] origin-left z-[70] shadow-[0_0_10px_#00FF00]"
        />

        <Header
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeSection={activeSection}
          setActiveSection={setActiveSection}
        />

        <main className="flex-1 pt-16 sm:pt-20 lg:pl-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10">{children}</div>
        </main>

        <div className="lg:pl-16">
          <Footer />
        </div>

        <ChatBot /> {/* ← ADDED (edit 2) */}
      </div>
    </MotionConfig>
  );
}