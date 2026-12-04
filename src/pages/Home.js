import React, { useContext } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { FiArrowUpRight, FiArrowRight, FiTruck, FiShield, FiHeart, FiZap, FiStar } from "react-icons/fi";
import BrandLogo from "../components/BrandLogo";
import { AuthContext } from "../context/AuthContext";
import { auth } from "../firebase";

const rise = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } } };

const Home = ({ user: propUser, role: propRole }) => {
  const authCtx = useContext(AuthContext);
  const activeUser = propUser ?? authCtx?.user ?? auth?.currentUser ?? null;
  const activeRole = propRole ?? authCtx?.userRole ?? null;
  const isSignedIn = Boolean(activeUser);
  const secondaryTo = !isSignedIn
    ? "/login"
    : activeRole === "admin"
      ? "/admin-dashboard"
      : "/user-dashboard";
  const secondaryLabel = !isSignedIn
    ? "Sign in to your account"
    : activeRole === "admin"
      ? "Go to Admin Dashboard"
      : "Go to your account";

  return (
  <div className="storefront">
    <section className="hero-stage">
      <div className="hero-orb hero-orb--one" /><div className="hero-orb hero-orb--two" /><div className="hero-grid" />
      <div className="hero-content">
        <motion.div className="hero-copy" initial="hidden" animate="visible" variants={rise}>
          <span className="eyebrow"><span className="eyebrow-dot" /> THE JOY OF A GOOD FIND</span>
          <h1>Good things.<br /><em>Great finds.</em><br />Fast to your door.</h1>
          <p>Discover everyday favourites, little upgrades and feel-good finds — all in one place.</p>
          <div className="hero-actions">
            <Link to="/products" className="button-primary">Explore the store <FiArrowUpRight /></Link>
            <Link to={secondaryTo} className="button-text">{secondaryLabel} <FiArrowRight /></Link>
          </div>
          <div className="hero-proof"><div className="proof-avatars"><span>✦</span><span>♡</span><span>✳</span></div><div><strong>Your next favourite is here</strong><small>Thoughtful picks for everyday living</small></div></div>
        </motion.div>
        <motion.div className="hero-art" initial={{ opacity: 0, scale: 0.88, rotate: 3 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.85, delay: 0.12, ease: "easeOut" }}>
          <div className="art-sun" /><div className="art-card"><span className="art-spark">✳</span><span>FRESH<br />FINDS</span></div>
          <div className="art-bag"><div className="bag-handle" /><div className="bag-face"><BrandLogo compact /><strong>GOOD<br />CHOICES.</strong><span>SHOP THE FEEL-GOOD</span></div></div>
          <div className="floating-tag floating-tag--top"><FiStar /> Made for your day</div><div className="floating-tag floating-tag--bottom"><FiZap /> A little more joy</div>
          <div className="art-confetti art-confetti--one">✦</div><div className="art-confetti art-confetti--two">✳</div>
        </motion.div>
      </div>
      <div className="hero-bottomline"><span>SHOP SMART. LIVE BRIGHT.</span><span>SCROLL TO EXPLORE ↓</span></div>
    </section>
    <section className="benefit-strip">
      <div><FiTruck /><span><strong>Convenient shopping</strong><small>Find what you need with ease</small></span></div>
      <div><FiShield /><span><strong>Secure account</strong><small>Your details stay protected</small></span></div>
      <div><FiHeart /><span><strong>Everyday favourites</strong><small>Useful picks, happy moments</small></span></div>
    </section>
    <section className="discover-section">
      <motion.div className="section-heading" initial="hidden" whileInView="visible" viewport={{ once: true }} variants={rise}>
        <div><span className="eyebrow eyebrow--dark">A BETTER WAY TO BROWSE</span><h2>Find your kind<br />of <em>awesome.</em></h2></div>
        <p>From daily essentials to those unexpected little upgrades, make room for things you’ll love using.</p>
      </motion.div>
      <div className="category-feature-grid">
        <Link to="/products" className="category-feature category-feature--orange"><span className="category-kicker">01 / THE EVERYDAY EDIT</span><span className="category-emoji">✳</span><h3>Little things.<br />Big difference.</h3><span className="category-link">Explore products <FiArrowUpRight /></span></Link>
        <Link to="/products" className="category-feature category-feature--dark"><span className="category-kicker">02 / THE GOOD STUFF</span><span className="category-emoji">✦</span><h3>Find the thing<br />you didn’t know<br />you needed.</h3><span className="category-link">Browse the collection <FiArrowUpRight /></span></Link>
        <div className="category-note"><span className="note-mark">“</span><p>Shopping should feel exciting, simple and a little bit delightful.</p><span>THAT’S THE SHOPXPRESS WAY.</span></div>
      </div>
    </section>
    <section className="closing-cta"><div><span className="eyebrow">READY WHEN YOU ARE</span><h2>Make today a<br /><em>good find.</em></h2></div><Link to="/products" className="button-light">Let’s go shopping <FiArrowUpRight /></Link><span className="cta-star">✳</span></section>
  </div>
  );
};
export default Home;
