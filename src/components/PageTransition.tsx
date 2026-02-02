import { motion, AnimatePresence, Easing } from "framer-motion";
import { useLocation } from "react-router-dom";
import { ReactNode } from "react";

interface PageTransitionProps {
    children: ReactNode;
}

const easeOut: Easing = [0.25, 0.1, 0.25, 1];
const easeIn: Easing = [0.42, 0, 1, 1];

const pageVariants = {
    initial: {
        opacity: 0,
        y: 20,
    },
    animate: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.3,
            ease: easeOut,
        },
    },
    exit: {
        opacity: 0,
        y: -10,
        transition: {
            duration: 0.2,
            ease: easeIn,
        },
    },
};

export function PageTransition({ children }: PageTransitionProps) {
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="min-h-screen"
            >
                {children}
            </motion.div>
        </AnimatePresence>
    );
}

// Fade in animation for elements
export const fadeIn = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: 0.3 } },
};

// Slide up animation
export const slideUp = {
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: easeOut } },
};

// Stagger children animation
export const stagger = {
    animate: {
        transition: {
            staggerChildren: 0.05,
        },
    },
};

// Scale up animation
export const scaleUp = {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1, transition: { duration: 0.3, ease: easeOut } },
};
